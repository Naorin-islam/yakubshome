"use client";

import { useMemo, useState } from "react";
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
import { formatDate, titleCase } from "@/lib/format";
import { maintenanceService } from "@/services";
import type { MaintenanceRequest, MaintenanceStatus } from "@/types";

type Filter = "ACTIVE" | MaintenanceStatus | "ALL";

function UpdateModal({ req, onClose, onSaved }: { req: MaintenanceRequest; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<MaintenanceStatus>(req.status);
  const [response, setResponse] = useState(req.ownerResponse);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await maintenanceService.update(req.id, { status, ownerResponse: response });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={req.title} description={`${req.tenantName} · Room ${req.roomNumber ?? "-"}`} onClose={onClose}>
      <div className="divide-y">
        <DetailRow label="Category">{titleCase(req.category)}</DetailRow>
        <DetailRow label="Priority"><Badge value={req.priority} /></DetailRow>
        <DetailRow label="Reported">{formatDate(req.createdAt)}</DetailRow>
        <DetailRow label="Phone">{req.tenantPhone ?? "-"}</DetailRow>
      </div>
      <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-700 whitespace-pre-wrap">{req.description}</div>

      <form onSubmit={submit} className="mt-5 space-y-4 border-t pt-5">
        <label className={labelClass}>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as MaintenanceStatus)} className={inputClass}>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </label>
        <label className={labelClass}>
          Response to Tenant
          <textarea rows={3} value={response} onChange={(e) => setResponse(e.target.value)} className={inputClass} placeholder="e.g. Electrician will visit tomorrow at 10 AM" />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Update Request</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function MaintenanceContent() {
  const { data, loading, error, reload } = useApi(() => maintenanceService.list());
  const [filter, setFilter] = useState<Filter>("ACTIVE");
  const [selected, setSelected] = useState<MaintenanceRequest | null>(null);

  const list = useMemo(() => data ?? [], [data]);
  const isActive = (r: MaintenanceRequest) => r.status === "OPEN" || r.status === "IN_PROGRESS";
  const filtered = list.filter((r) =>
    filter === "ALL" ? true : filter === "ACTIVE" ? isActive(r) : r.status === filter
  );

  return (
    <>
      <PageHeader title="Maintenance Requests" description="Manage repair requests from tenants." />

      <div className="dashboard-card overflow-hidden">
        <div className="border-b p-5">
          <FilterTabs<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ACTIVE", label: "Open & In Progress", count: list.filter(isActive).length },
              { value: "RESOLVED", label: "Resolved", count: list.filter((r) => r.status === "RESOLVED").length },
              { value: "CLOSED", label: "Closed", count: list.filter((r) => r.status === "CLOSED").length },
              { value: "ALL", label: "All", count: list.length },
            ]}
          />
        </div>

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No requests" description="Maintenance requests from tenants will show up here." />
        ) : (
          <ul className="divide-y">
            {filtered.map((r) => (
              <li key={r.id}>
                <button onClick={() => setSelected(r)} className="flex w-full flex-col gap-2 p-5 text-left transition hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">{r.title}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {r.tenantName} · Room {r.roomNumber ?? "-"} · {titleCase(r.category)} · {formatDate(r.createdAt)}
                    </p>
                    {r.ownerResponse && <p className="mt-1 text-xs text-emerald-700">Response: {r.ownerResponse}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Badge value={r.priority} />
                    <Badge value={r.status} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && (
        <UpdateModal
          req={selected}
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

export default function MaintenancePage() {
  return (
    <DashboardLayout>
      <MaintenanceContent />
    </DashboardLayout>
  );
}
