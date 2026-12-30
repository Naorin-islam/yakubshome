"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CreditCard,
  DoorOpen,
  FileText,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import StatCard from "@/components/StatCard";
import { Badge, EmptyState, ErrorAlert, Loading } from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { dashboardService } from "@/services";
import { formatCurrency, formatDate, formatMonth, titleCase } from "@/lib/format";

function DashboardContent() {
  const { data, loading, error } = useApi(dashboardService.summary);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorAlert message={error} />;

  const maxIncome = Math.max(1, ...data.income.map((i) => i.amount));
  const collectionRate = data.billedThisMonth
    ? Math.round((data.collectedThisMonth / data.billedThisMonth) * 100)
    : 0;

  const tasks = [
    {
      count: data.pendingApplications,
      label: "pending applications",
      hint: "Waiting for your review",
      href: "/applications",
      icon: FileText,
      color: "bg-blue-50 text-blue-600",
    },
    {
      count: data.pendingPayments,
      label: "payments to confirm",
      hint: "Submitted by tenants",
      href: "/payments",
      icon: CreditCard,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      count: data.unpaidBills,
      label: "unpaid bills",
      hint: `${formatCurrency(data.totalDue)} outstanding`,
      href: "/bills",
      icon: Wallet,
      color: "bg-amber-50 text-amber-600",
    },
    {
      count: data.openMaintenance,
      label: "open maintenance requests",
      hint: "Repairs and complaints",
      href: "/maintenance",
      icon: Wrench,
      color: "bg-red-50 text-red-600",
    },
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Dashboard Overview</h1>
          <p className="mt-2 text-sm text-gray-500">
            Welcome back! Here is your property summary.
          </p>
        </div>
        <div className="rounded-lg border bg-white px-4 py-2 text-sm text-gray-600">
          {formatMonth(data.month)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Rooms"
          value={String(data.rooms.total)}
          description={`${data.rooms.maintenance} under maintenance`}
          icon={DoorOpen}
        />
        <StatCard
          title="Occupied Rooms"
          value={String(data.rooms.occupied)}
          description={`${data.activeTenants} active tenants`}
          icon={Users}
        />
        <StatCard
          title="Available Rooms"
          value={String(data.rooms.available)}
          description="Ready for new tenants"
          icon={FileText}
        />
        <StatCard
          title="Collected This Month"
          value={formatCurrency(data.collectedThisMonth)}
          description={`of ${formatCurrency(data.billedThisMonth)} billed (${collectionRate}%)`}
          icon={Wallet}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="dashboard-card p-6 xl:col-span-2">
          <h2 className="text-lg font-bold text-gray-900">Income (last 6 months)</h2>
          <p className="mt-1 text-sm text-gray-500">Confirmed payments received</p>

          <div className="mt-6 flex h-52 items-end gap-3">
            {data.income.map((item, i) => (
              <div key={item.month} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-semibold text-gray-700">
                  {item.amount ? formatCurrency(item.amount) : ""}
                </span>
                <div className="flex h-40 w-full items-end">
                  <div
                    className="bar-grow w-full rounded-t-lg bg-emerald-600"
                    style={{ height: `${Math.max(2, (item.amount / maxIncome) * 100)}%`, animationDelay: `${300 + i * 80}ms` }}
                    title={`${formatMonth(item.month)}: ${formatCurrency(item.amount)}`}
                  />
                </div>
                <span className="text-xs text-gray-500">
                  {formatMonth(item.month).slice(0, 3)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="dashboard-card p-6">
          <h2 className="text-lg font-bold text-gray-900">Needs Attention</h2>
          <p className="mt-1 text-sm text-gray-500">Things waiting for you</p>

          <div className="mt-5 space-y-2">
            {tasks.map((task) => {
              const Icon = task.icon;
              return (
                <Link
                  key={task.href}
                  href={task.href}
                  className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-gray-50"
                >
                  <div className={`rounded-lg p-2 ${task.color}`}>
                    <Icon size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {task.count} {task.label}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">{task.hint}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="dashboard-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Recent Payments</h2>
            <Link
              href="/payments"
              className="flex items-center gap-1 text-sm font-semibold text-emerald-700"
            >
              View All <ArrowUpRight size={16} />
            </Link>
          </div>

          {data.recentPayments.length === 0 ? (
            <EmptyState title="No payments yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase text-gray-400">
                    <th className="pb-3">Tenant</th>
                    <th className="pb-3">Amount</th>
                    <th className="pb-3">Method</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentPayments.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="py-3">
                        <p className="font-medium text-gray-800">{p.tenantName}</p>
                        <p className="text-xs text-gray-500">
                          Room {p.roomNumber} · {formatDate(p.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 font-semibold text-gray-800">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="py-3 text-gray-500">{titleCase(p.method)}</td>
                      <td className="py-3">
                        <Badge value={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="dashboard-card p-6">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle size={20} className="text-red-500" />
            <h2 className="text-lg font-bold text-gray-900">Overdue Bills</h2>
          </div>

          {data.overdueBills.length === 0 ? (
            <EmptyState title="No overdue bills" description="All bills are paid on time." />
          ) : (
            <ul className="divide-y">
              {data.overdueBills.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800">
                      {b.tenantName} · Room {b.roomNumber}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatMonth(b.month)} · due {formatDate(b.dueDate)}
                    </p>
                  </div>
                  <span className="font-semibold text-red-600">
                    {formatCurrency(b.totalAmount - b.paidAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <DashboardContent />
    </DashboardLayout>
  );
}
