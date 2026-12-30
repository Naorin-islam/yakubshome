"use client";

import { formatCurrency } from "@/lib/format";
import type { PublicRoom } from "@/types";

const COLUMNS = 3;

/** "3rd Floor" -> 3; anything without a number is the ground floor. */
export function floorLevel(floor: string) {
  return Number.parseInt(floor, 10) || 0;
}

/** One row per floor, top floor first. `null` is a dark window. */
function floorsOf(rooms: PublicRoom[]) {
  if (rooms.length === 0) return Array.from({ length: 5 }, () => Array<PublicRoom | null>(COLUMNS).fill(null));

  const levels = rooms.map((r) => floorLevel(r.floor));
  const top = Math.max(...levels);
  const bottom = Math.min(1, ...levels);
  const rows = Array.from({ length: top - bottom + 1 }, (_, i) =>
    rooms.filter((r) => floorLevel(r.floor) === top - i)
  );
  const columns = Math.max(COLUMNS, ...rows.map((r) => r.length));
  return rows.map((row) => [...row, ...Array<null>(columns - row.length).fill(null)]);
}

/** The house, drawn from the rooms: each lit window is a room open for rent. */
export default function Building({
  name,
  rooms,
  selectedId,
  onSelect,
}: {
  name: string;
  rooms: PublicRoom[];
  selectedId?: number;
  onSelect: (room: PublicRoom) => void;
}) {
  const floors = floorsOf(rooms);

  return (
    <div className="building">
      <div aria-hidden className="roof">
        <span className="tank" />
        <span className="rail" />
      </div>
      <div className="wall">
        {floors.map((row, f) => (
          <div key={f} className="floor" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
            {row.map((room, c) =>
              room ? (
                <button
                  key={room.id}
                  type="button"
                  aria-pressed={room.id === selectedId}
                  aria-label={`Room ${room.roomNumber}, ${room.roomType}, ${formatCurrency(room.rent)} per month`}
                  onClick={() => onSelect(room)}
                  className="window lit"
                  // Lights come on from the ground up.
                  style={{ animationDelay: `${(floors.length - 1 - f) * 160 + c * 70}ms` }}
                >
                  {room.roomNumber}
                </button>
              ) : (
                <span key={`dark-${c}`} aria-hidden className="window" />
              )
            )}
          </div>
        ))}
        <div aria-hidden className="entrance">
          <span className="nameboard">{name}</span>
          <span className="door" />
        </div>
      </div>
    </div>
  );
}
