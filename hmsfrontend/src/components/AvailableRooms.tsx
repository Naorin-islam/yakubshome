"use client";

import { useState } from "react";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import RoomCard from "@/components/RoomCard";
import { EmptyState, ErrorAlert, Loading } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import type { PublicRoom } from "@/types";

const FIRST = 6;

/** Homepage list of rooms open for rent. No login needed. */
export default function AvailableRooms({
  rooms,
  loading,
  error,
}: {
  rooms: PublicRoom[] | null;
  loading: boolean;
  error: string;
}) {
  const { user } = useAuth();
  const [type, setType] = useState("ALL");
  const [showAll, setShowAll] = useState(false);

  const all = rooms ?? [];
  const types = [...new Set(all.map((r) => r.roomType))];
  const matching = all.filter((r) => type === "ALL" || r.roomType === type);
  const shown = showAll ? matching : matching.slice(0, FIRST);

  return (
    <section id="rooms" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-10 md:py-28">
      <Reveal className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 md:text-5xl">Available rooms</h2>
          <p className="mt-3 text-lg text-gray-600">You only need an account to apply.</p>
        </div>
        {types.length > 1 && (
          <div role="group" aria-label="Room type" className="flex flex-wrap gap-2">
            {["ALL", ...types].map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={type === t}
                onClick={() => setType(t)}
                className={`rounded-full border px-5 py-2.5 text-sm font-bold transition duration-300 ${
                  type === t
                    ? "border-gray-900 bg-gray-900 text-white dark:text-[#14110f]"
                    : "border-gray-200 text-gray-600 hover:border-gray-900 hover:text-gray-900"
                }`}
              >
                {t === "ALL" ? "All rooms" : t}
              </button>
            ))}
          </div>
        )}
      </Reveal>

      {loading ? (
        <Loading />
      ) : error || !rooms ? (
        <ErrorAlert message={error} />
      ) : all.length === 0 ? (
        <div className="dashboard-card">
          <EmptyState title="No rooms available right now" description="Please check back later." />
        </div>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((room, i) => (
              <Reveal key={room.id} delay={(i % 3) * 90}>
                <div className="flex h-full transition duration-300 hover:-translate-y-1.5 [&>*]:w-full [&>*]:transition-shadow [&>*]:duration-300 hover:[&>*]:shadow-xl">
                  <RoomCard room={room}>
                    {(!user || user.role === "TENANT") && (
                      <Link
                        href={user ? "/tenant/rooms" : "/register"}
                        className="mt-5 inline-flex h-12 items-center justify-center rounded-full border border-gray-900 font-bold text-gray-900 transition duration-300 hover:bg-gray-900 hover:text-white dark:hover:text-[#14110f]"
                      >
                        {user ? "Apply now" : "Create account to apply"}
                      </Link>
                    )}
                  </RoomCard>
                </div>
              </Reveal>
            ))}
          </div>
          {matching.length > FIRST && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setShowAll(!showAll)} className="h-14 rounded-full border border-gray-400 px-8 font-bold text-gray-900 transition duration-300 hover:-translate-y-0.5 hover:border-gray-900">
                {showAll ? "Show fewer rooms" : `Show all ${matching.length} rooms`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
