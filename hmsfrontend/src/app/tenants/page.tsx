"use client";

import { useMemo, useState } from "react";
import { Eye, LogOut, Search, UserPlus } from "lucide-react";
import Avatar from "@/components/Avatar";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
  DetailRow,
  EmptyState,
  ErrorAlert,
  FilterTabs,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency, formatDate, formatMonth, todayISO } from "@/lib/format";
import { roomService, tenantService } from "@/services";
import type { Room, Tenancy } from "@/types";

type Filter = "ACTIVE" | "ENDED" | "ALL";

function AddTenantModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { data: rooms, loading } = useApi(() => roomService.list("AVAILABLE"));
  const [form, setForm] = useState({
    roomId: "",
    name: "",
    email: "",
    phone: "",
    nidNumber: "",
    password: "",
    startDate: todayISO(),
    deposit: "0",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await tenantService.assign({
        ...form,
        roomId: Number(form.roomId),
        deposit: Number(form.deposit),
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
      title="Add Tenant"
      description="Assign a tenant to an available room. A tenant account is created with the temporary password you set."
      onClose={onClose}
      size="lg"
    >
      {loading ? (
        <Loading />
      ) : (rooms ?? []).length === 0 ? (
        <EmptyState title="No available rooms" description="Free up or add a room first." />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>
              Room *
              <select required value={form.roomId} onChange={set("roomId")} className={inputClass}>
                <option value="">Select an available room</option>
                {(rooms ?? []).map((r: Room) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} · {r.roomType} · {formatCurrency(r.rent)}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Full Name *
              <input required value={form.name} onChange={set("name")} className={inputClass} />
            </label>
            <label className={labelClass}>
              Email *
              <input required type="email" value={form.email} onChange={set("email")} className={inputClass} />
            </label>
            <label className={labelClass}>
              Phone *
              <input required value={form.phone} onChange={set("phone")} className={inputClass} placeholder="01XXXXXXXXX" />
            </label>
            <label className={labelClass}>
              NID Number *
              <input required value={form.nidNumber} onChange={set("nidNumber")} className={inputClass} placeholder="10, 13 or 17 digits" />
            </label>
            <label className={labelClass}>
              Temporary Password *
              <input required type="text" minLength={8} value={form.password} onChange={set("password")} className={inputClass} placeholder="At least 8 characters" />
            </label>
            <label className={labelClass}>
              Start Date *
              <input required type="date" value={form.startDate} onChange={set("startDate")} className={inputClass} />
            </label>
            <label className={labelClass}>
              Advance Deposit (BDT)
              <input type="number" min="0" value={form.deposit} onChange={set("deposit")} className={inputClass} />
            </label>
          </div>
          <ErrorAlert message={error} />
          <div className="flex justify-end gap-3 border-t pt-5">
            <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
            <SubmitButton loading={saving}>Add Tenant</SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

function TenantDetailsModal({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { data: t, loading, error, reload } = useApi(() => tenantService.get(id), [id]);
  const [ending, setEnding] = useState(false);
  const [endDate, setEndDate] = useState(todayISO());
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  async function endTenancy(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    try {
      setSaving(true);
      await tenantService.end(id, endDate);
      setEnding(false);
      await reload();
      onChanged();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={t ? t.name : "Tenant"} description={t ? `Room ${t.roomNumber} · ${t.roomType}` : undefined} onClose={onClose} size="lg">
      {loading ? (
        <Loading />
      ) : error || !t ? (
        <ErrorAlert message={error} />
      ) : (
        <div className="space-y-6">
          <Avatar name={t.name} picture={t.avatar} className="h-24 w-24 text-3xl" />
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div className="divide-y">
              <DetailRow label="Status"><Badge value={t.status} /></DetailRow>
              <DetailRow label="Email">{t.email}</DetailRow>
              <DetailRow label="Phone">{t.phone ?? "-"}</DetailRow>
              <DetailRow label="NID">{t.nidNumber ?? "-"}</DetailRow>
            </div>
            <div className="divide-y">
              <DetailRow label="Monthly Rent">{formatCurrency(t.monthlyRent)}</DetailRow>
              <DetailRow label="Deposit">{formatCurrency(t.deposit)}</DetailRow>
              <DetailRow label="Start Date">{formatDate(t.startDate)}</DetailRow>
              <DetailRow label="End Date">{formatDate(t.endDate)}</DetailRow>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-semibold text-gray-900">Bills</h3>
            {(t.bills ?? []).length === 0 ? (
              <p className="text-sm text-gray-500">No bills yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2">Month</th>
                      <th className="px-4 py-2">Total</th>
                      <th className="px-4 py-2">Paid</th>
                      <th className="px-4 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {t.bills!.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-2">{formatMonth(b.month)}</td>
                        <td className="px-4 py-2">{formatCurrency(b.totalAmount)}</td>
                        <td className="px-4 py-2">{formatCurrency(b.paidAmount)}</td>
                        <td className="px-4 py-2"><Badge value={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-sm text-gray-600">
              Outstanding due: <span className="font-semibold text-red-600">{formatCurrency(t.dueAmount)}</span>
            </p>
          </div>

          {t.status === "ACTIVE" && (
            <div className="border-t pt-5">
              {ending ? (
                <form onSubmit={endTenancy} className="space-y-3">
                  <p className="text-sm text-gray-600">
                    Ending the tenancy marks Room {t.roomNumber} as available again. Bills and payment history are kept.
                  </p>
                  <label className={labelClass}>
                    Move-out Date
                    <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
                  </label>
                  <ErrorAlert message={actionError} />
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setEnding(false)} className={secondaryButton}>Cancel</button>
                    <button type="submit" disabled={saving} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                      Confirm Move-out
                    </button>
                  </div>
                </form>
              ) : (
                <button onClick={() => setEnding(true)} className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100">
                  <LogOut size={16} /> End Tenancy
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function TenantsContent() {
  const { data, loading, error, reload } = useApi(() => tenantService.list());
  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [viewId, setViewId] = useState<number | null>(null);

  const list = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (t: Tenancy) =>
        (filter === "ALL" || t.status === filter) &&
        (!q ||
          t.name.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          (t.phone ?? "").includes(q) ||
          t.roomNumber.toLowerCase().includes(q))
    );
  }, [list, filter, search]);

  return (
    <>
      <PageHeader
        title="Tenant Management"
        description="Manage tenant profiles, rooms and move-outs."
        action={
          <button onClick={() => setAdding(true)} className="primary-button inline-flex items-center gap-2">
            <UserPlus size={18} /> Add Tenant
          </button>
        }
      />

      <div className="dashboard-card overflow-hidden">
        <div className="flex flex-col gap-4 border-b p-5 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ACTIVE", label: "Active", count: list.filter((t) => t.status === "ACTIVE").length },
              { value: "ENDED", label: "Former", count: list.filter((t) => t.status === "ENDED").length },
              { value: "ALL", label: "All", count: list.length },
            ]}
          />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, room..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-600 lg:w-64"
            />
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No tenants found" description="Approve an application or add a tenant directly." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-6 py-4">Tenant</th>
                  <th className="px-6 py-4">Room</th>
                  <th className="px-6 py-4">Rent</th>
                  <th className="px-6 py-4">Since</th>
                  <th className="px-6 py-4">Due</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={t.name} picture={t.avatar} />
                        <div>
                          <p className="font-semibold text-gray-900">{t.name}</p>
                          <p className="text-xs text-gray-500">{t.phone ?? t.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">Room {t.roomNumber}</td>
                    <td className="px-6 py-4 font-medium text-gray-900">{formatCurrency(t.monthlyRent)}</td>
                    <td className="px-6 py-4 text-gray-600">{formatDate(t.startDate)}</td>
                    <td className={`px-6 py-4 font-semibold ${t.dueAmount > 0 ? "text-red-600" : "text-gray-500"}`}>
                      {formatCurrency(t.dueAmount)}
                    </td>
                    <td className="px-6 py-4"><Badge value={t.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => setViewId(t.id)} title="View details" className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700">
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adding && (
        <AddTenantModal
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void reload();
          }}
        />
      )}
      {viewId !== null && (
        <TenantDetailsModal id={viewId} onClose={() => setViewId(null)} onChanged={() => void reload()} />
      )}
    </>
  );
}

export default function TenantsPage() {
  return (
    <DashboardLayout>
      <TenantsContent />
    </DashboardLayout>
  );
}
