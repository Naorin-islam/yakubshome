"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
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
import { formatDate } from "@/lib/format";
import { complaintService } from "@/services";
import type { Complaint, ComplaintStatus } from "@/types";

type Filter = "ACTIVE" | "RESOLVED" | "ALL";

function ReplyModal({ complaint, onClose, onSaved }: { complaint: Complaint; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [reply, setReply] = useState(complaint.reply);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await complaintService.update(complaint.id, { status, reply });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={complaint.subject}
      description={`${complaint.tenantName} · Room ${complaint.roomNumber ?? "-"} · ${complaint.tenantPhone ?? "no phone"} · ${formatDate(complaint.createdAt)}`}
      onClose={onClose}
    >
      <div className="whitespace-pre-wrap break-words rounded-xl bg-gray-50 p-4 text-sm text-gray-700">{complaint.details}</div>
      <form onSubmit={submit} className="mt-5 space-y-4 border-t pt-5">
        <label className={labelClass}>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus)} className={inputClass}>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </label>
        <label className={labelClass}>
          Reply to Tenant
          <textarea rows={3} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} className={inputClass} placeholder="The tenant gets a notification" />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Save</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function ComplaintsContent() {
  const { data, loading, error, reload } = useApi(complaintService.list);
  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [selected, setSelected] = useState<Complaint | null>(null);

  const list = data ?? [];
  const resolved = list.filter((c) => c.status === "RESOLVED");
  const active = list.filter((c) => c.status !== "RESOLVED");
  const shown = filter === "ALL" ? list : filter === "RESOLVED" ? resolved : active;

  return (
    <>
      <PageHeader title="Complaints" description="Read and answer tenant complaints. Other tenants cannot see them." />

      <div className="dashboard-card overflow-hidden">
        <div className="border-b p-5">
          <FilterTabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ACTIVE", label: "Open & In Progress", count: active.length },
              { value: "RESOLVED", label: "Resolved", count: resolved.length },
              { value: "ALL", label: "All", count: list.length },
            ]}
          />
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : shown.length === 0 ? (
          <EmptyState title="No complaints" description="You get a notification when a tenant complains." />
        ) : (
          <ul className="divide-y">
            {shown.map((c) => (
              <li key={c.id}>
                <button onClick={() => setSelected(c)} className="flex w-full items-start gap-4 p-5 text-left transition hover:bg-gray-50">
                  <Avatar name={c.tenantName} picture={c.tenantAvatar} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-900">{c.subject}</span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {c.tenantName} · Room {c.roomNumber ?? "-"} · {formatDate(c.createdAt)}
                    </span>
                    <span className="mt-2 line-clamp-2 text-sm text-gray-600">{c.details}</span>
                    {c.reply && <span className="mt-1 block text-xs text-emerald-700">Reply: {c.reply}</span>}
                  </span>
                  <Badge value={c.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && (
        <ReplyModal
          complaint={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            void reload();
          }}
        />
      )}
    </>
  );
}

export default function ComplaintsPage() {
  return (
    <DashboardLayout>
      <ComplaintsContent />
    </DashboardLayout>
  );
}
