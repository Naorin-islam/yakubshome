"use client";

import { Menu, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "./Avatar";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { titleCase } from "@/lib/format";

interface HeaderProps {
  onMenuClick: () => void;
}

export default function Header({ onMenuClick }: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-gray-200 bg-white px-5 md:px-8 print:hidden">
      <button
        onClick={onMenuClick}
        className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>

      <div className="ml-auto flex items-center gap-3">
        <ThemeToggle />
        <NotificationBell />
        <Link
          href={user?.role === "TENANT" ? "/tenant/profile" : "/profile"}
          title="My profile"
          className="flex items-center gap-2 rounded-xl p-1 hover:bg-gray-50"
        >
          <Avatar name={user?.name ?? ""} picture={user?.avatar} />

          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-gray-800">{user?.name}</p>
            <p className="text-xs text-gray-500">
              {user ? titleCase(user.role) : ""}
            </p>
          </div>
        </Link>

        <button
          onClick={handleLogout}
          title="Logout"
          aria-label="Logout"
          className="ml-2 rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={20} />
        </button>
      </div>
    </header>
  );
}
