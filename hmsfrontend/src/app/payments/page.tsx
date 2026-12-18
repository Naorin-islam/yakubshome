"use client";

import { useMemo, useState } from "react";
import { Check, Receipt, X } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge, EmptyState, ErrorAlert, FilterTabs, Loading, PageHeader } from "@/components/ui";
import { ReceiptModal } from "@/components/billing";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency, formatDate, formatMonth, titleCase } from "@/lib/format";
import { paymentService, settingsService } from "@/services";
import type { Payment, PaymentStatus } from "@/types";

type Filter = "ALL" | PaymentStatus;

function PaymentsContent() {
  const { data, loading, error, reload } = useApi(() => paymentService.list());
  const { data: settings } = useApi(settingsService.get);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const list = useMemo(() => data ?? [], [data]);
  const filtered = list.filter((p) => filter === "ALL" || p.status === filter);
  const count = (s: PaymentStatus) => list.filter((p) => p.status === s).length;
  const confirmedTotal = list.filter((p) => p.status === "CONFIRMED").reduce((s, p) => s + p.amount, 0);

  async function review(p: Payment, action: "confirm" | "reject") {
    let note: string | undefined;
    if (action === "reject") {
      const reason = window.prompt("Reason for rejecting this payment (shown to the tenant):");
      if (reason === null) return;
      note = reason;
    }
    setActionError("");
    try {
      setBusyId(p.id);
      if (action === "confirm") await paymentService.confirm(p.id);
      else await paymentService.reject(p.id, note);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Payment Management"
        description="Confirm tenant payments, view transactions and print receipts."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Total Confirmed</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(confirmedTotal)}</p>
        </div>
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Waiting for Confirmation</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">{count("PENDING")}</p>
        </div>
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Transactions</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{list.length}</p>
        </div>
      </div>

      <ErrorAlert message={actionError} />

      <div className="dashboard-card mt-3 overflow-hidden">
        <div className="border-b p-5">
          <FilterTabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ALL", label: "All", count: list.length },
              { value: "PENDING", label: "Pending", count: count("PENDING") },
              { value: "CONFIRMED", label: "Confirmed", count: count("CONFIRMED") },
              { value: "REJECTED", label: "Rejected", count: count("REJECTED") },
            ]}
          />
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No payments" description="Payments submitted by tenants or recorded from Bills appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Tenant</th>
                  <th className="px-5 py-4">Bill</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Method</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 text-gray-600">{formatDate(p.createdAt)}</td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">{p.tenantName}</p>
                      <p className="text-xs text-gray-500">Room {p.roomNumber}</p>
                    </td>
                    <td className="px-5 py-4 text-gray-600">{formatMonth(p.month)}</td>
                    <td className="px-5 py-4 font-semibold text-gray-900">{formatCurrency(p.amount)}</td>
                    <td className="px-5 py-4 text-gray-600">
                      {titleCase(p.method)}
                      {p.transactionId && <span className="block font-mono text-xs text-gray-400">{p.transactionId}</span>}
                    </td>
                    <td className="px-5 py-4">
                      <Badge value={p.status} />
                      {p.status === "REJECTED" && p.note && <span className="mt-1 block text-xs text-gray-500">{p.note}</span>}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        {p.status === "PENDING" ? (
                          <>
                            <button disabled={busyId === p.id} onClick={() => review(p, "confirm")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                              <Check size={14} /> Confirm
                            </button>
                            <button disabled={busyId === p.id} onClick={() => review(p, "reject")} className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50">
                              <X size={14} /> Reject
                            </button>
                          </>
                        ) : p.status === "CONFIRMED" ? (
                          <button onClick={() => setReceipt(p)} title="Receipt" className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700">
                            <Receipt size={17} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {receipt && (
        <ReceiptModal payment={receipt} propertyName={settings?.propertyName} onClose={() => setReceipt(null)} />
      )}
    </>
  );
}

export default function PaymentsPage() {
  return (
    <DashboardLayout>
      <PaymentsContent />
    </DashboardLayout>
  );
}
