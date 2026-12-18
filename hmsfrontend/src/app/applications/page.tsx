"use client";

import { useMemo, useState } from "react";
import { Check, Eye, X } from "lucide-react";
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
import { formatCurrency, formatDate } from "@/lib/format";
import { applicationService } from "@/services";
import type { Application, ApplicationStatus } from "@/types";

type Filter = "PENDING" | "APPROVED" | "REJECTED" | "ALL";

function ReviewModal({
  app,
  onClose,
  onDone,
}: {
  app: Application;
  onClose: () => void;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"view" | "approve" | "reject">("view");
  const [note, setNote] = useState("");
  const [deposit, setDeposit] = useState(String(app.rent));
  const [startDate, setStartDate] = useState(app.moveInDate);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      if (mode === "approve") {
        await applicationService.approve(app.id, { ownerNote: note, deposit: Number(deposit), startDate });
      } else {
        await applicationService.reject(app.id, note);
      }
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Application #${app.id}`} description={`Room ${app.roomNumber} · ${app.roomType}`} onClose={onClose} size="lg">
      <div className="grid gap-x-8 sm:grid-cols-2">
        <div className="divide-y">
          <DetailRow label="Applicant">{app.applicantName}</DetailRow>
          <DetailRow label="Email">{app.applicantEmail}</DetailRow>
          <DetailRow label="Phone">{app.applicantPhone ?? "-"}</DetailRow>
          <DetailRow label="NID Number">{app.nidNumber}</DetailRow>
          <DetailRow label="Occupation">{app.occupation}</DetailRow>
        </div>
        <div className="divide-y">
          <DetailRow label="Status"><Badge value={app.status} /></DetailRow>
          <DetailRow label="Family Members">{app.familyMembers}</DetailRow>
          <DetailRow label="Move-in Date">{formatDate(app.moveInDate)}</DetailRow>
          <DetailRow label="Room Rent">{formatCurrency(app.rent)}</DetailRow>
          <DetailRow label="Applied On">{formatDate(app.createdAt)}</DetailRow>
        </div>
      </div>

      {app.message && (
        <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
          <p className="mb-1 font-medium text-gray-900">Message from applicant</p>
          {app.message}
        </div>
      )}

      {app.ownerNote && (
        <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="mb-1 font-medium">Your note</p>
          {app.ownerNote}
        </div>
      )}

      {app.status === "PENDING" && (
        <div className="mt-6 border-t pt-5">
          {mode === "view" ? (
            <div className="flex flex-wrap justify-end gap-3">
              <button onClick={() => setMode("reject")} className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100">
                <X size={16} /> Reject
              </button>
              <button
                onClick={() => setMode("approve")}
                disabled={app.roomStatus !== "AVAILABLE"}
                className="primary-button inline-flex items-center gap-2 disabled:opacity-50"
                title={app.roomStatus !== "AVAILABLE" ? "Room is no longer available" : undefined}
              >
                <Check size={16} /> Approve
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {mode === "approve" && (
                <>
                  <p className="text-sm text-gray-600">
                    Approving creates a tenancy for {app.applicantName}, marks Room {app.roomNumber} as occupied,
                    and rejects other pending applications for this room.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>
                      Tenancy Start Date
                      <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
                    </label>
                    <label className={labelClass}>
                      Advance Deposit (BDT)
                      <input type="number" min="0" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={inputClass} />
                    </label>
                  </div>
                </>
              )}
              <label className={labelClass}>
                {mode === "approve" ? "Note to tenant (optional)" : "Reason for rejection"}
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} required={mode === "reject"} />
              </label>
              <ErrorAlert message={error} />
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setMode("view")} className={secondaryButton}>Back</button>
                <SubmitButton loading={saving} className={mode === "reject" ? "!bg-red-600 hover:!bg-red-700" : ""}>
                  {mode === "approve" ? "Approve Application" : "Reject Application"}
                </SubmitButton>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}

function ApplicationsContent() {
  const { data, loading, error, reload } = useApi(applicationService.list);
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [selected, setSelected] = useState<Application | null>(null);

  const list = useMemo(() => data ?? [], [data]);
  const filtered = list.filter((a) => filter === "ALL" || a.status === filter);
  const count = (s: ApplicationStatus) => list.filter((a) => a.status === s).length;

  return (
    <>
      <PageHeader title="Rental Applications" description="Review tenant applications and NID verification." />

      <div className="dashboard-card overflow-hidden">
        <div className="border-b p-5">
          <FilterTabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "PENDING", label: "Pending", count: count("PENDING") },
              { value: "APPROVED", label: "Approved", count: count("APPROVED") },
              { value: "REJECTED", label: "Rejected", count: count("REJECTED") },
              { value: "ALL", label: "All", count: list.length },
            ]}
          />
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No applications" description="Tenant applications for available rooms will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-6 py-4">Applicant</th>
                  <th className="px-6 py-4">Room</th>
                  <th className="px-6 py-4">NID</th>
                  <th className="px-6 py-4">Move-in</th>
                  <th className="px-6 py-4">Applied</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={a.applicantName} picture={a.applicantAvatar} />
                        <div>
                          <p className="font-semibold text-gray-900">{a.applicantName}</p>
                          <p className="text-xs text-gray-500">{a.applicantPhone ?? a.applicantEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      Room {a.roomNumber}
                      <span className="block text-xs text-gray-400">{formatCurrency(a.rent)}/month</span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-600">{a.nidNumber}</td>
                    <td className="px-6 py-4 text-gray-600">{formatDate(a.moveInDate)}</td>
                    <td className="px-6 py-4 text-gray-600">{formatDate(a.createdAt)}</td>
                    <td className="px-6 py-4"><Badge value={a.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => setSelected(a)} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
                        <Eye size={16} /> {a.status === "PENDING" ? "Review" : "View"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <ReviewModal
          app={selected}
          onClose={() => setSelected(null)}
          onDone={() => {
            setSelected(null);
            void reload();
          }}
        />
      )}
    </>
  );
}

export default function ApplicationsPage() {
  return (
    <DashboardLayout>
      <ApplicationsContent />
    </DashboardLayout>
  );
}
