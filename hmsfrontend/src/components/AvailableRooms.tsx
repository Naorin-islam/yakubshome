"use client";

import { useState } from "react";
import Link from "next/link";
import { BedDouble } from "lucide-react";
import RoomCard from "@/components/RoomCard";
import { EmptyState, ErrorAlert, FilterTabs, Loading, secondaryButton } from "@/components/ui";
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
    <section id="rooms" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-16 md:px-10 md:py-20">
      <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-serif text-3xl font-bold tracking-tight text-gray-900 md:text-4xl">Available rooms</h2>
          <p className="mt-3 text-gray-600">Open to everyone. You only need an account when you want to apply.</p>
        </div>
        {types.length > 1 && (
          <FilterTabs
            value={type}
            onChange={setType}
            options={[
              { value: "ALL", label: "All", count: all.length },
              ...types.map((t) => ({ value: t, label: t, count: all.filter((r) => r.roomType === t).length })),
            ]}
          />
        )}
      </div>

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
            {shown.map((room) => (
              <RoomCard key={room.id} room={room}>
                {(!user || user.role === "TENANT") && (
                  <Link
                    href={user ? "/tenant/rooms" : "/register"}
                    className="primary-button mt-5 inline-flex items-center justify-center gap-2"
                  >
                    <BedDouble size={16} /> {user ? "Apply Now" : "Create Account to Apply"}
                  </Link>
                )}
              </RoomCard>
            ))}
          </div>
          {matching.length > FIRST && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setShowAll(!showAll)} className={secondaryButton}>
                {showAll ? "Show fewer rooms" : `Show all ${matching.length} rooms`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
