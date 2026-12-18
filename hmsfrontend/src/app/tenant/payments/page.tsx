"use client";

import { useState } from "react";
import { Receipt } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge, EmptyState, ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { ReceiptModal } from "@/components/billing";
import { useApi } from "@/hooks/useApi";
import { formatCurrency, formatDate, formatMonth, titleCase } from "@/lib/format";
import { paymentService, settingsService } from "@/services";
import type { Payment } from "@/types";

function PaymentsContent() {
  const { data, loading, error } = useApi(() => paymentService.list());
  const { data: settings } = useApi(settingsService.get);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const payments = data ?? [];

  return (
    <>
      <PageHeader title="Payment History" description="All your payments and receipts." />

      <div className="dashboard-card overflow-hidden">
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : payments.length === 0 ? (
          <EmptyState title="No payments yet" description="Pay a bill from the My Bills page." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Bill</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Method</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 text-gray-600">{formatDate(p.createdAt)}</td>
                    <td className="px-5 py-4">{formatMonth(p.month)}</td>
                    <td className="px-5 py-4 font-semibold">{formatCurrency(p.amount)}</td>
                    <td className="px-5 py-4 text-gray-600">
                      {titleCase(p.method)}
                      {p.transactionId && <span className="block font-mono text-xs text-gray-400">{p.transactionId}</span>}
                    </td>
                    <td className="px-5 py-4">
                      <Badge value={p.status} />
                      {p.status === "REJECTED" && p.note && <span className="mt-1 block text-xs text-gray-500">{p.note}</span>}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {p.status === "CONFIRMED" && (
                        <button onClick={() => setReceipt(p)} title="View receipt" className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700">
                          <Receipt size={17} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {receipt && <ReceiptModal payment={receipt} propertyName={settings?.propertyName} onClose={() => setReceipt(null)} />}
    </>
  );
}

export default function TenantPaymentsPage() {
  return (
    <DashboardLayout role="TENANT">
      <PaymentsContent />
    </DashboardLayout>
  );
}
