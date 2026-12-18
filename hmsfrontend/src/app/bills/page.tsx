"use client";

import { useMemo, useState } from "react";
import { Eye, Pencil, Plus, Trash2, Wallet, Zap } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  SuccessAlert,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { BillDetailsModal, PaymentFormModal, remainingDue } from "@/components/billing";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { currentMonthISO, formatCurrency, formatDate, formatMonth } from "@/lib/format";
import { billService, paymentService } from "@/services";
import type { Bill } from "@/types";

function EditBillModal({ bill, onClose, onSaved }: { bill: Bill; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    rentAmount: String(bill.rentAmount),
    previousReading: String(bill.previousReading),
    currentReading: bill.currentReading ? String(bill.currentReading) : "",
    unitRate: String(bill.unitRate),
    otherCharges: String(bill.otherCharges),
    otherNote: bill.otherNote,
    dueDate: bill.dueDate,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const units = Number(form.currentReading) > 0 ? Number(form.currentReading) - Number(form.previousReading) : 0;
  const electricity = Math.max(0, units) * Number(form.unitRate || 0);
  const total = Number(form.rentAmount || 0) + electricity + Number(form.otherCharges || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await billService.update(bill.id, {
        rentAmount: Number(form.rentAmount),
        previousReading: Number(form.previousReading),
        currentReading: Number(form.currentReading || 0),
        unitRate: Number(form.unitRate),
        otherCharges: Number(form.otherCharges || 0),
        otherNote: form.otherNote,
        dueDate: form.dueDate,
      });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Edit Bill · ${formatMonth(bill.month)}`}
      description={`${bill.tenantName} · Room ${bill.roomNumber}`}
      onClose={onClose}
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className={labelClass}>
            Previous Reading
            <input type="number" min="0" step="0.01" value={form.previousReading} onChange={set("previousReading")} className={inputClass} />
          </label>
          <label className={labelClass}>
            Current Reading
            <input type="number" min="0" step="0.01" value={form.currentReading} onChange={set("currentReading")} className={inputClass} placeholder="Meter reading" />
          </label>
          <label className={labelClass}>
            Rate per Unit
            <input type="number" min="0" step="0.01" value={form.unitRate} onChange={set("unitRate")} className={inputClass} />
          </label>
          <label className={labelClass}>
            Rent
            <input type="number" min="0" value={form.rentAmount} onChange={set("rentAmount")} className={inputClass} />
          </label>
          <label className={labelClass}>
            Other Charges
            <input type="number" min="0" value={form.otherCharges} onChange={set("otherCharges")} className={inputClass} />
          </label>
          <label className={labelClass}>
            Due Date
            <input type="date" required value={form.dueDate} onChange={set("dueDate")} className={inputClass} />
          </label>
        </div>
        <label className={labelClass}>
          Other Charges Note
          <input value={form.otherNote} onChange={set("otherNote")} className={inputClass} placeholder="e.g. Water, gas, service charge" />
        </label>

        <div className="rounded-xl bg-gray-50 p-4 text-sm">
          <div className="flex justify-between"><span>Units used</span><span>{units > 0 ? units : 0}</span></div>
          <div className="flex justify-between"><span>Electricity</span><span>{formatCurrency(electricity)}</span></div>
          <div className="mt-2 flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{formatCurrency(total)}</span></div>
        </div>

        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-5">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Save Bill</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function BillsContent() {
  const [month, setMonth] = useState(currentMonthISO());
  const { data, loading, error, reload } = useApi(() => billService.list(month ? { month } : undefined), [month]);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [viewing, setViewing] = useState<Bill | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [generating, setGenerating] = useState(false);

  const bills = useMemo(() => data ?? [], [data]);
  const totals = bills.reduce(
    (acc, b) => ({ billed: acc.billed + b.totalAmount, paid: acc.paid + b.paidAmount }),
    { billed: 0, paid: 0 }
  );

  async function generate() {
    if (!month) return;
    setMessage("");
    setActionError("");
    try {
      setGenerating(true);
      const { created } = await billService.generate(month);
      setMessage(
        created
          ? `Created ${created} bill(s) for ${formatMonth(month)}. Add meter readings with the edit button.`
          : `All active tenants already have a bill for ${formatMonth(month)}.`
      );
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  async function remove(bill: Bill) {
    if (!window.confirm(`Delete the ${formatMonth(bill.month)} bill for ${bill.tenantName}?`)) return;
    setActionError("");
    try {
      await billService.remove(bill.id);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  async function view(bill: Bill) {
    try {
      setViewing(await billService.get(bill.id));
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Bill Management"
        description="Generate monthly rent bills and add electricity meter readings."
        action={
          <button onClick={generate} disabled={generating || !month} className="primary-button inline-flex items-center gap-2 disabled:opacity-60">
            <Plus size={18} /> Generate Bills for {month ? formatMonth(month) : "month"}
          </button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Total Billed</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{formatCurrency(totals.billed)}</p>
        </div>
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Collected</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{formatCurrency(totals.paid)}</p>
        </div>
        <div className="dashboard-card p-5">
          <p className="text-sm text-gray-500">Outstanding</p>
          <p className="mt-2 text-2xl font-bold text-red-600">{formatCurrency(totals.billed - totals.paid)}</p>
        </div>
      </div>

      <div className="space-y-3">
        <SuccessAlert message={message} />
        <ErrorAlert message={actionError} />
      </div>

      <div className="dashboard-card mt-3 overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b p-5">
          <label className={labelClass}>
            Billing Month
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={`${inputClass} sm:w-52`} />
          </label>
          <button onClick={() => setMonth("")} className={`${secondaryButton} mb-0.5`}>Show all months</button>
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : bills.length === 0 ? (
          <EmptyState title="No bills" description="Use “Generate Bills” to create this month's bills for all active tenants." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4">Tenant</th>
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
                    <td className="px-5 py-4">
                      <p className="font-semibold text-gray-900">{b.tenantName}</p>
                      <p className="text-xs text-gray-500">Room {b.roomNumber}</p>
                    </td>
                    <td className="px-5 py-4 text-gray-600">{formatMonth(b.month)}</td>
                    <td className="px-5 py-4">{formatCurrency(b.rentAmount)}</td>
                    <td className="px-5 py-4">
                      {b.currentReading > 0 ? (
                        <>
                          {formatCurrency(b.electricityAmount)}
                          <span className="block text-xs text-gray-400">{b.units} units</span>
                        </>
                      ) : (
                        <button onClick={() => setEditing(b)} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline">
                          <Zap size={14} /> Add reading
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-4 font-semibold text-gray-900">{formatCurrency(b.totalAmount)}</td>
                    <td className="px-5 py-4 text-gray-600">
                      {formatCurrency(b.paidAmount)}
                      {b.pendingAmount > 0 && (
                        <span className="block text-xs text-amber-600">+{formatCurrency(b.pendingAmount)} pending</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-gray-600">{formatDate(b.dueDate)}</td>
                    <td className="px-5 py-4"><Badge value={b.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <button title="View" onClick={() => view(b)} className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700"><Eye size={17} /></button>
                        <button title="Edit / meter reading" onClick={() => setEditing(b)} className="rounded-lg p-2 text-gray-500 hover:bg-blue-50 hover:text-blue-600"><Pencil size={17} /></button>
                        {remainingDue(b) > 0 && (
                          <button title="Record payment" onClick={() => setPaying(b)} className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700"><Wallet size={17} /></button>
                        )}
                        {b.paidAmount === 0 && b.pendingAmount === 0 && (
                          <button title="Delete" onClick={() => remove(b)} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={17} /></button>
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

      {editing && (
        <EditBillModal
          bill={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      )}
      {viewing && <BillDetailsModal bill={viewing} onClose={() => setViewing(null)} />}
      {paying && (
        <PaymentFormModal
          bill={paying}
          mode="owner"
          onClose={() => setPaying(null)}
          onSubmit={async (body) => {
            await paymentService.record(body);
            setPaying(null);
            await reload();
          }}
        />
      )}
    </>
  );
}

export default function BillsPage() {
  return (
    <DashboardLayout>
      <BillsContent />
    </DashboardLayout>
  );
}
