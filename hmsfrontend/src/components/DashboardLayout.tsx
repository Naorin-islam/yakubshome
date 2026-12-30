"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types";

export function homeFor(role: UserRole) {
  return role === "TENANT" ? "/tenant/dashboard" : "/dashboard";
}

/** The admin can open every owner page. */
function canOpen(userRole: UserRole, pageRole: UserRole) {
  return userRole === pageRole || (userRole === "ADMIN" && pageRole === "OWNER");
}

/**
 * Shell for every signed-in page. Children are rendered only after the
 * session is confirmed and the user has the required role.
 */
export default function DashboardLayout({
  children,
  role = "OWNER",
}: {
  children: React.ReactNode;
  role?: UserRole;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (!canOpen(user.role, role)) router.replace(homeFor(user.role));
  }, [user, loading, role, router]);

  if (loading || !user || !canOpen(user.role, role)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Checking authentication...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-(--background)">
      <Sidebar role={user.role} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="min-h-screen lg:ml-64">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="app-main p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
