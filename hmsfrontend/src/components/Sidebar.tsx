"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  DoorOpen,
  Users,
  FileText,
  Receipt,
  CreditCard,
  Wrench,
  MessageSquareWarning,
  Settings,
  Building2,
  UserCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types";

const ownerMenu = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Rooms", path: "/rooms", icon: DoorOpen },
  { name: "Tenants", path: "/tenants", icon: Users },
  { name: "Applications", path: "/applications", icon: FileText },
  { name: "Bills", path: "/bills", icon: Receipt },
  { name: "Payments", path: "/payments", icon: CreditCard },
  { name: "Maintenance", path: "/maintenance", icon: Wrench },
  { name: "Complaints", path: "/complaints", icon: MessageSquareWarning },
  { name: "Settings", path: "/settings", icon: Settings },
  { name: "My Profile", path: "/profile", icon: UserCircle },
];

const adminMenu = [
  ...ownerMenu.slice(0, -2),
  { name: "Users", path: "/users", icon: ShieldCheck },
  ...ownerMenu.slice(-2),
];

const tenantMenu = [
  { name: "Dashboard", path: "/tenant/dashboard", icon: LayoutDashboard },
  { name: "Find a Room", path: "/tenant/rooms", icon: DoorOpen },
  { name: "My Applications", path: "/tenant/applications", icon: FileText },
  { name: "My Bills", path: "/tenant/bills", icon: Receipt },
  { name: "Payment History", path: "/tenant/payments", icon: CreditCard },
  { name: "Maintenance", path: "/tenant/maintenance", icon: Wrench },
  { name: "Complaints", path: "/tenant/complaints", icon: MessageSquareWarning },
  { name: "My Profile", path: "/tenant/profile", icon: UserCircle },
];

interface SidebarProps {
  role: UserRole;
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ role, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { propertyName } = useAuth();
  const menuItems = role === "ADMIN" ? adminMenu : role === "OWNER" ? ownerMenu : tenantMenu;

  return (
    <>
      {open && (
        <div className="fade-in fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-300 ease-out lg:translate-x-0 print:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-700 p-2 text-white">
              <Building2 size={23} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">{propertyName}</h1>
              <p className="text-xs text-gray-500">
                {role === "TENANT" ? "Tenant Portal" : "Property Management"}
              </p>
            </div>
          </div>

          <button onClick={onClose} className="lg:hidden" aria-label="Close sidebar">
            <X size={21} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Main Menu
          </p>

          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.path;

              return (
                <Link
                  key={item.path}
                  href={item.path}
                  aria-current={active ? "page" : undefined}
                  onClick={onClose}
                  className={`menu-link flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <Icon size={19} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t p-5">
          <div className="rounded-xl bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              {role === "TENANT" ? "Tenant Account" : role === "ADMIN" ? "Admin Account" : "Owner Account"}
            </p>
            <p className="mt-1 text-xs text-emerald-700">{propertyName}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
