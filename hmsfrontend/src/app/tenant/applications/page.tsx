"use client";

import { useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge, EmptyState, ErrorAlert, Loading, PageHeader } from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { applicationService } from "@/services";

function ApplicationsContent() {
  const { data, loading, error, reload } = useApi(applicationService.list);
  const [actionError, setActionError] = useState("");

  async function cancel(id: number) {
    if (!window.confirm("Cancel this application?")) return;
    setActionError("");
    try {
      await applicationService.cancel(id);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="My Applications"
        description="Track the status of your rental applications."
        action={<Link href="/tenant/rooms" className="primary-button">Find a Room</Link>}
      />
      <ErrorAlert message={actionError} />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorAlert message={error} />
      ) : (data ?? []).length === 0 ? (
        <div className="dashboard-card">
          <EmptyState title="No applications yet" description="Apply for an available room to get started." />
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {data!.map((a) => (
            <div key={a.id} className="dashboard-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Room {a.roomNumber}</h2>
                  <p className="text-sm text-gray-500">
                    {a.roomType} · {formatCurrency(a.rent)}/month · applied {formatDate(a.createdAt)}
                  </p>
                </div>
                <Badge value={a.status} />
              </div>
              <div className="mt-4 grid gap-2 text-sm text-gray-600 sm:grid-cols-3">
                <p>Move-in: <span className="font-medium text-gray-900">{formatDate(a.moveInDate)}</span></p>
                <p>People: <span className="font-medium text-gray-900">{a.familyMembers}</span></p>
                <p>Occupation: <span className="font-medium text-gray-900">{a.occupation}</span></p>
              </div>
              {a.ownerNote && (
                <p className={`mt-4 rounded-xl p-3 text-sm ${a.status === "APPROVED" ? "bg-emerald-50 text-emerald-800" : "bg-gray-50 text-gray-700"}`}>
                  <span className="font-semibold">Owner&apos;s note:</span> {a.ownerNote}
                </p>
              )}
              {a.status === "APPROVED" && (
                <p className="mt-4 text-sm text-emerald-700">
                  Congratulations! Your room is ready. See your <Link href="/tenant/dashboard" className="font-semibold underline">dashboard</Link>.
                </p>
              )}
              {a.status === "PENDING" && (
                <button onClick={() => cancel(a.id)} className="mt-4 text-sm font-semibold text-red-600 hover:underline">
                  Cancel application
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function TenantApplicationsPage() {
  return (
    <DashboardLayout role="TENANT">
      <ApplicationsContent />
    </DashboardLayout>
  );
}
