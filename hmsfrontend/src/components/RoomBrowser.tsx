"use client";

import { useState } from "react";
import Link from "next/link";
import { floorLevel } from "@/components/Building";
import { RoomGallery } from "@/components/RoomMedia";
import { ErrorAlert, Loading } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { formatCurrency } from "@/lib/format";
import type { PublicRoom } from "@/types";

/** Homepage list of rooms open for rent, with the chosen one in full. No login needed. */
export default function RoomBrowser({
  rooms,
  loading,
  error,
  selected,
  onSelect,
}: {
  rooms: PublicRoom[];
  loading: boolean;
  error: string;
  selected: PublicRoom | null;
  onSelect: (room: PublicRoom) => void;
}) {
  const { user } = useAuth();
  const [type, setType] = useState("");

  if (loading) return <Loading label="Loading rooms..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!selected) {
    return <p className="text-xl">Every room is taken right now. Please check again later.</p>;
  }

  const types = [...new Set(rooms.map((r) => r.roomType))];
  const matching = rooms.filter((r) => !type || r.roomType === type);
  const floors = [...new Set(matching.map((r) => r.floor))].sort((a, b) => floorLevel(a) - floorLevel(b));
  const facts = [
    ["Type", selected.roomType],
    ["Floor", selected.floor],
    ["Size", selected.size],
    ["Room for", `${selected.capacity} ${selected.capacity === 1 ? "person" : "people"}`],
    ["Kitchen", selected.kitchens],
    ["Washroom", selected.washrooms],
  ];

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-20">
      <article id="room-details" key={selected.id} className="room-swap scroll-mt-24 lg:sticky lg:top-24">
        <RoomGallery room={selected} />
        <div className="mt-7 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h3 className="text-4xl font-bold">Room {selected.roomNumber}</h3>
          <p className="text-3xl font-bold">
            {formatCurrency(selected.rent)} <span className="text-lg font-medium">a month</span>
          </p>
        </div>
        {selected.description && <p className="mt-3 max-w-prose text-lg">{selected.description}</p>}
        <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="soft">{label}</dt>
              <dd className="text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {(!user || user.role === "TENANT") && (
          <Link href={user ? "/tenant/rooms" : "/register"} className="button solid mt-8">
            {user ? "Apply for a room" : "Create account to apply"}
          </Link>
        )}
      </article>

      <div>
        {types.length > 1 && (
          <div role="group" aria-label="Room type" className="mb-6 flex flex-wrap gap-x-6 gap-y-2">
            {["", ...types].map((t) => (
              <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className="type-filter">
                {t || "All rooms"}
              </button>
            ))}
          </div>
        )}
        {floors.map((floor) => (
          <section key={floor} className="mb-6">
            <h3 className="soft mb-1">{floor}</h3>
            <ul>
              {matching.filter((r) => r.floor === floor).map((room) => (
                <li key={room.id}>
                  <button type="button" aria-pressed={room.id === selected.id} onClick={() => onSelect(room)} className="room-row">
                    <span className="text-xl font-bold">{room.roomNumber}</span>
                    <span>{room.roomType}</span>
                    <span className="font-semibold tabular-nums">{formatCurrency(room.rent)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
