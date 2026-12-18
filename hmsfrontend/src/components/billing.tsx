"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import {
  Badge,
  DetailRow,
  ErrorAlert,
  Modal,
  SubmitButton,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { formatCurrency, formatDate, formatMonth, titleCase } from "@/lib/format";
import type { Bill, Payment, PaymentInput, PaymentMethod } from "@/types";

export const PAYMENT_METHODS: PaymentMethod[] = ["BKASH", "NAGAD", "ROCKET", "BANK", "CASH"];

export function remainingDue(bill: Bill) {
  return Math.max(0, Math.round((bill.totalAmount - bill.paidAmount - (bill.pendingAmount ?? 0)) * 100) / 100);
}

/** Itemised bill, used by both owner and tenant. */
export function BillBreakdown({ bill }: { bill: Bill }) {
  return (
    <div>
      <div className="divide-y">
        <DetailRow label="Room Rent">{formatCurrency(bill.rentAmount)}</DetailRow>
        <DetailRow label="Electricity">
          {formatCurrency(bill.electricityAmount)}
          <span className="block text-xs font-normal text-gray-500">
            {bill.currentReading > 0
              ? `${bill.previousReading} → ${bill.currentReading} = ${bill.units} units × ${formatCurrency(bill.unitRate)}`
              : "Meter not read yet"}
          </span>
        </DetailRow>
        {bill.otherCharges > 0 && (
          <DetailRow label={`Other${bill.otherNote ? ` (${bill.otherNote})` : ""}`}>
            {formatCurrency(bill.otherCharges)}
          </DetailRow>
        )}
        <DetailRow label="Total">
          <span className="text-base font-bold">{formatCurrency(bill.totalAmount)}</span>
        </DetailRow>
        <DetailRow label="Paid">{formatCurrency(bill.paidAmount)}</DetailRow>
        {bill.pendingAmount > 0 && (
          <DetailRow label="Awaiting confirmation">{formatCurrency(bill.pendingAmount)}</DetailRow>
        )}
        <DetailRow label="Remaining">
          <span className="font-bold text-red-600">
            {formatCurrency(Math.max(0, bill.totalAmount - bill.paidAmount))}
          </span>
        </DetailRow>
        <DetailRow label="Due Date">{formatDate(bill.dueDate)}</DetailRow>
        <DetailRow label="Status"><Badge value={bill.status} /></DetailRow>
      </div>
    </div>
  );
}

export function BillDetailsModal({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  return (
    <Modal
      title={`Bill · ${formatMonth(bill.month)}`}
      description={`${bill.tenantName} · Room ${bill.roomNumber}`}
      onClose={onClose}
    >
      <BillBreakdown bill={bill} />
      {bill.payments && bill.payments.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Payments</h3>
          <ul className="divide-y rounded-xl border text-sm">
            {bill.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between px-4 py-2">
                <span>
                  {formatCurrency(p.amount)} · {titleCase(p.method)}
                  <span className="block text-xs text-gray-500">{formatDate(p.createdAt)}</span>
                </span>
                <Badge value={p.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-3 print:hidden">
        <button onClick={() => window.print()} className={`${secondaryButton} inline-flex items-center gap-2`}>
          <Printer size={16} /> Print
        </button>
      </div>
    </Modal>
  );
}

export function PaymentFormModal({
  bill,
  mode,
  onClose,
  onSubmit,
}: {
  bill: Bill;
  mode: "tenant" | "owner";
  onClose: () => void;
  onSubmit: (body: PaymentInput) => Promise<unknown>;
}) {
  const due = remainingDue(bill);
  const [form, setForm] = useState({
    amount: String(due),
    method: (mode === "owner" ? "CASH" : "BKASH") as PaymentMethod,
    transactionId: "",
    note: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await onSubmit({ billId: bill.id, ...form, amount: Number(form.amount) });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={mode === "owner" ? "Record Payment" : "Pay Bill"}
      description={`${formatMonth(bill.month)} · Room ${bill.roomNumber} · ${formatCurrency(due)} due`}
      onClose={onClose}
      size="sm"
    >
      <form onSubmit={submit} className="space-y-4">
        {mode === "tenant" && (
          <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
            Send the money using bKash, Nagad, Rocket or bank transfer, then enter the transaction ID here.
            The owner will confirm it after checking.
          </p>
        )}
        <label className={labelClass}>
          Amount (BDT)
          <input type="number" required min="1" max={due} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputClass} />
        </label>
        <label className={labelClass}>
          Payment Method
          <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })} className={inputClass}>
            {PAYMENT_METHODS.filter((m) => mode === "owner" || m !== "CASH").map((m) => (
              <option key={m} value={m}>{m === "BKASH" ? "bKash" : titleCase(m)}</option>
            ))}
          </select>
        </label>
        {form.method !== "CASH" && (
          <label className={labelClass}>
            Transaction ID
            <input required minLength={4} value={form.transactionId} onChange={(e) => setForm({ ...form, transactionId: e.target.value })} className={inputClass} placeholder="e.g. 9A7B6C5D4E" />
          </label>
        )}
        <label className={labelClass}>
          Note (optional)
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputClass} />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>{mode === "owner" ? "Record Payment" : "Submit Payment"}</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

export function ReceiptModal({
  payment,
  propertyName,
  onClose,
}: {
  payment: Payment;
  propertyName?: string;
  onClose: () => void;
}) {
  return (
    <Modal title="Payment Receipt" description={propertyName} onClose={onClose} size="sm">
      <div className="rounded-xl border border-dashed p-4">
        <div className="divide-y">
          <DetailRow label="Receipt No.">#{String(payment.id).padStart(6, "0")}</DetailRow>
          <DetailRow label="Date">{formatDate(payment.createdAt)}</DetailRow>
          <DetailRow label="Tenant">{payment.tenantName}</DetailRow>
          <DetailRow label="Room">{payment.roomNumber}</DetailRow>
          <DetailRow label="Bill Month">{formatMonth(payment.month)}</DetailRow>
          <DetailRow label="Method">{titleCase(payment.method)}</DetailRow>
          {payment.transactionId && <DetailRow label="Transaction ID">{payment.transactionId}</DetailRow>}
          <DetailRow label="Amount">
            <span className="text-lg font-bold text-emerald-700">{formatCurrency(payment.amount)}</span>
          </DetailRow>
          <DetailRow label="Status"><Badge value={payment.status} /></DetailRow>
        </div>
      </div>
      <div className="mt-6 flex justify-end print:hidden">
        <button onClick={() => window.print()} className={`${secondaryButton} inline-flex items-center gap-2`}>
          <Printer size={16} /> Print Receipt
        </button>
      </div>
    </Modal>
  );
}
