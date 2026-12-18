import { Bath, CookingPot, Layers, Ruler, Users } from "lucide-react";
import { RoomGallery } from "@/components/RoomMedia";
import { formatCurrency } from "@/lib/format";
import type { PublicRoom } from "@/types";

/** An available room with its gallery; `children` is the action button. */
export default function RoomCard({ room, children }: { room: PublicRoom; children: React.ReactNode }) {
  return (
    <div className="dashboard-card flex flex-col p-5">
      <RoomGallery room={room} />
      <div className="mt-4 flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Room {room.roomNumber}</h2>
          <p className="text-sm text-gray-500">{room.roomType}</p>
        </div>
        <p className="text-lg font-bold text-emerald-700">
          {formatCurrency(room.rent)}
          <span className="block text-right text-xs font-normal text-gray-500">per month</span>
        </p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-gray-600">
        <span className="flex items-center gap-1"><Layers size={14} /> {room.floor}</span>
        <span className="flex items-center gap-1"><Ruler size={14} /> {room.size}</span>
        <span className="flex items-center gap-1"><Users size={14} /> {room.capacity} person(s)</span>
        <span className="flex items-center gap-1"><CookingPot size={14} /> {room.kitchens} kitchen</span>
        <span className="flex items-center gap-1"><Bath size={14} /> {room.washrooms} washroom</span>
      </div>
      <p className="mt-4 flex-1 text-sm text-gray-600">{room.description || "No description."}</p>
      {children}
    </div>
  );
}
