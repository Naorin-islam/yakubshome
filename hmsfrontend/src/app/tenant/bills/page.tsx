"use client";

import { useState } from "react";
import { Eye, Wallet } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge, EmptyState, ErrorAlert, Loading, PageHeader, SuccessAlert } from "@/components/ui";
import { BillDetailsModal, PaymentFormModal, remainingDue } from "@/components/billing";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency, formatDate, formatMonth } from "@/lib/format";
import { billService, paymentService } from "@/services";
import type { Bill } from "@/types";

function BillsContent() {
  const { data, loading, error, reload } = useApi(() => billService.list());
  const [viewing, setViewing] = useState<Bill | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const bills = data ?? [];
  const totalDue = bills.reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0);

  async function view(bill: Bill) {
    try {
      setViewing(await billService.get(bill.id));
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="My Bills" description="Monthly rent and electricity bills." />

      <div className="dashboard-card mb-6 flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-sm text-gray-500">Total Outstanding</p>
          <p className="mt-1 text-3xl font-bold text-gray-900">{formatCurrency(totalDue)}</p>
        </div>
        <p className="max-w-md text-sm text-gray-500">
          Pay through bKash, Nagad, Rocket or bank transfer and submit the transaction ID. Cash payments are recorded by the owner.
        </p>
      </div>

      <div className="space-y-3">
        <SuccessAlert message={message} />
        <ErrorAlert message={actionError} />
      </div>

      <div className="dashboard-card mt-3 overflow-hidden">
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : bills.length === 0 ? (
          <EmptyState title="No bills yet" description="Your monthly bills will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4">Month</th>
                  <th className="px-5 py-4">Rent</th>
                  <th className="px-5 py-4">Electricity</th>
                  <th className="px-5 py-4">Total</th>
                  <th className="px-5 py-4">Paid</th>
                  <th className="px-5 py-4">Due Date</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bills.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-medium text-gray-900">{formatMonth(b.month)}</td>
                    <td className="px-5 py-4">{formatCurrency(b.rentAmount)}</td>
                    <td className="px-5 py-4">
                      {formatCurrency(b.electricityAmount)}
                      {b.units > 0 && <span className="block text-xs text-gray-400">{b.units} units</span>}
                    </td>
                    <td className="px-5 py-4 font-semibold">{formatCurrency(b.totalAmount)}</td>
                    <td className="px-5 py-4">
                      {formatCurrency(b.paidAmount)}
                      {b.pendingAmount > 0 && <span className="block text-xs text-amber-600">{formatCurrency(b.pendingAmount)} awaiting confirmation</span>}
                    </td>
                    <td className="px-5 py-4 text-gray-600">{formatDate(b.dueDate)}</td>
                    <td className="px-5 py-4"><Badge value={b.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button title="View bill" onClick={() => view(b)} className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700"><Eye size={17} /></button>
                        {remainingDue(b) > 0 && (
                          <button onClick={() => setPaying(b)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800">
                            <Wallet size={14} /> Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewing && <BillDetailsModal bill={viewing} onClose={() => setViewing(null)} />}
      {paying && (
        <PaymentFormModal
          bill={paying}
          mode="tenant"
          onClose={() => setPaying(null)}
          onSubmit={async (body) => {
            await paymentService.submit(body);
            setPaying(null);
            setMessage("Payment submitted. The owner will confirm it shortly.");
            await reload();
          }}
        />
      )}
    </>
  );
}

export default function TenantBillsPage() {
  return (
    <DashboardLayout role="TENANT">
      <BillsContent />
    </DashboardLayout>
  );
}
