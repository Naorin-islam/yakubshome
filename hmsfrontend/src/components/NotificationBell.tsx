"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import { formatDate } from "@/lib/format";
import { notificationService } from "@/services";
import type { Notification } from "@/types";

const CHECK_EVERY_MS = 20_000;

export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useApi(notificationService.list);
  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  useEffect(() => {
    const check = () => {
      if (!document.hidden) void reload();
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reload]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openItem(item: Notification) {
    setOpen(false);
    if (!item.isRead) await notificationService.read(item.id).catch(() => {});
    // Already on that page: load it again so the new entry shows.
    if (pathname === item.link) window.location.reload();
    else {
      router.push(item.link);
      void reload();
    }
  }

  async function readAll() {
    await notificationService.readAll().catch(() => {});
    void reload();
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          if (!open) void reload();
        }}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative rounded-xl border border-gray-200 bg-white p-2 text-gray-700 hover:bg-gray-50"
      >
        {/* A new key restarts the ring when the unread count changes. */}
        <Bell key={unread} size={20} className={unread > 0 ? "bell-ring" : ""} />
        {unread > 0 && (
          <span key={`count-${unread}`} className="pop-in absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="pop-in origin-top-right fixed inset-x-4 top-20 z-40 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="font-bold text-gray-900">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-sm font-semibold text-emerald-700 hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="p-6 text-center text-sm text-gray-500">{error || "No notifications yet."}</p>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-gray-50 ${item.isRead ? "" : "bg-emerald-50"}`}
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.isRead ? "bg-transparent" : "bg-emerald-600"}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-gray-900">{item.title}</span>
                      <span className="block truncate text-sm text-gray-600">{item.body}</span>
                      <span className="block text-xs text-gray-500">{formatDate(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
