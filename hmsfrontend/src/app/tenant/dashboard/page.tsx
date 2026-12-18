"use client";

import Link from "next/link";
import { ArrowUpRight, DoorOpen, Home, Receipt, Wallet, Wrench } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import StatCard from "@/components/StatCard";
import { Badge, DetailRow, ErrorAlert, Loading } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { formatCurrency, formatDate, formatMonth } from "@/lib/format";
import {
  applicationService,
  billService,
  maintenanceService,
  settingsService,
  tenantService,
} from "@/services";

function TenantDashboardContent() {
  const { user } = useAuth();
  const { data, loading, error } = useApi(async () => {
    const [tenancy, bills, applications, maintenance, settings] = await Promise.all([
      tenantService.mine(),
      billService.list(),
      applicationService.list(),
      maintenanceService.list(),
      settingsService.get(),
    ]);
    return { tenancy, bills, applications, maintenance, settings };
  });

  if (loading) return <Loading />;
  if (error || !data) return <ErrorAlert message={error} />;

  const { tenancy, bills, applications, maintenance, settings } = data;
  const unpaid = bills.filter((b) => b.status !== "PAID");
  const totalDue = unpaid.reduce((s, b) => s + b.totalAmount - b.paidAmount, 0);
  const pendingApp = applications.find((a) => a.status === "PENDING");
  const openRequests = maintenance.filter((m) => m.status === "OPEN" || m.status === "IN_PROGRESS");

  return (
    <>
      <div className="mb-8">
        <h1 className="page-title">Welcome, {user?.name}</h1>
        <p className="mt-2 text-sm text-gray-500">{settings.propertyName} · {settings.propertyAddress}</p>
      </div>

      {!tenancy ? (
        <div className="dashboard-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <DoorOpen size={28} />
          </div>
          {pendingApp ? (
            <>
              <h2 className="mt-4 text-xl font-bold text-gray-900">Your application is under review</h2>
              <p className="mt-2 text-sm text-gray-500">
                You applied for Room {pendingApp.roomNumber} on {formatDate(pendingApp.createdAt)}. The owner will review it soon.
              </p>
              <Link href="/tenant/applications" className="primary-button mt-6 inline-block">View Application</Link>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-xl font-bold text-gray-900">You don&apos;t have a room yet</h2>
              <p className="mt-2 text-sm text-gray-500">Browse available rooms and send a rental application.</p>
              <Link href="/tenant/rooms" className="primary-button mt-6 inline-block">Find a Room</Link>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="My Room" value={`Room ${tenancy.roomNumber}`} description={`${tenancy.roomType} · ${tenancy.floor}`} icon={Home} />
            <StatCard title="Monthly Rent" value={formatCurrency(tenancy.monthlyRent)} description={`Since ${formatDate(tenancy.startDate)}`} icon={Receipt} />
            <StatCard title="Total Due" value={formatCurrency(totalDue)} description={`${unpaid.length} unpaid bill(s)`} icon={Wallet} />
            <StatCard title="Open Requests" value={String(openRequests.length)} description="Maintenance in progress" icon={Wrench} />
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-3">
            <div className="dashboard-card p-6 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">Unpaid Bills</h2>
                <Link href="/tenant/bills" className="flex items-center gap-1 text-sm font-semibold text-emerald-700">
                  All Bills <ArrowUpRight size={16} />
                </Link>
              </div>
              {unpaid.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">You&apos;re all paid up. 🎉</p>
              ) : (
                <ul className="divide-y">
                  {unpaid.map((b) => (
                    <li key={b.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-800">{formatMonth(b.month)}</p>
                        <p className="text-xs text-gray-500">Due {formatDate(b.dueDate)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-gray-900">{formatCurrency(b.totalAmount - b.paidAmount)}</span>
                        <Badge value={b.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="dashboard-card p-6">
              <h2 className="text-lg font-bold text-gray-900">Contact</h2>
              <div className="mt-3 divide-y">
                <DetailRow label="Property">{settings.propertyName}</DetailRow>
                <DetailRow label="Owner Phone">{settings.ownerPhone || "-"}</DetailRow>
                <DetailRow label="Deposit Paid">{formatCurrency(tenancy.deposit)}</DetailRow>
              </div>
              <Link href="/tenant/maintenance" className="primary-button mt-5 inline-flex w-full items-center justify-center gap-2">
                <Wrench size={16} /> Report a Problem
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default function TenantDashboard() {
  return (
    <DashboardLayout role="TENANT">
      <TenantDashboardContent />
    </DashboardLayout>
  );
}
