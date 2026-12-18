"use client";

import { useMemo, useState } from "react";
import { BedDouble, Eye, Images, Pencil, Plus, Search, Trash2, Users, Wrench } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
  DetailRow,
  EmptyState,
  ErrorAlert,
  FilterTabs,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { MediaManager } from "@/components/RoomMedia";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { roomService } from "@/services";
import type { Room, RoomInput, RoomStatus } from "@/types";

const emptyForm = {
  roomNumber: "",
  roomType: "Single Room",
  floor: "",
  size: "",
  rent: "",
  capacity: "1",
  kitchens: "1",
  washrooms: "1",
  status: "AVAILABLE" as RoomStatus,
  description: "",
};

type StatusFilter = "ALL" | RoomStatus;

function RoomsContent() {
  const { data: rooms, loading, error, reload, setData } = useApi(() => roomService.list());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [viewing, setViewing] = useState<Room | null>(null);
  const [mediaRoom, setMediaRoom] = useState<Room | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  const list = useMemo(() => rooms ?? [], [rooms]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (room) =>
        (statusFilter === "ALL" || room.status === statusFilter) &&
        (!q ||
          room.roomNumber.toLowerCase().includes(q) ||
          room.roomType.toLowerCase().includes(q) ||
          room.floor.toLowerCase().includes(q) ||
          (room.tenantName ?? "").toLowerCase().includes(q))
    );
  }, [list, search, statusFilter]);

  const count = (s: RoomStatus) => list.filter((r) => r.status === s).length;

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(room: Room) {
    setEditing(room);
    setForm({
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      floor: room.floor,
      size: room.size,
      rent: String(room.rent),
      capacity: String(room.capacity),
      kitchens: String(room.kitchens),
      washrooms: String(room.washrooms),
      status: room.status,
      description: room.description,
    });
    setFormError("");
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const body: RoomInput = {
      ...form,
      rent: Number(form.rent),
      capacity: Number(form.capacity),
      kitchens: Number(form.kitchens),
      washrooms: Number(form.washrooms),
    };
    try {
      setSaving(true);
      if (editing) await roomService.update(editing.id, body);
      else await roomService.create(body);
      setShowForm(false);
      await reload();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(room: Room) {
    if (!window.confirm(`Delete Room ${room.roomNumber}? This cannot be undone.`)) return;
    setActionError("");
    try {
      await roomService.remove(room.id);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  const stats = [
    { label: "Total Rooms", value: list.length, icon: BedDouble, color: "bg-emerald-50 text-emerald-700" },
    { label: "Available", value: count("AVAILABLE"), icon: BedDouble, color: "bg-emerald-50 text-emerald-600" },
    { label: "Occupied", value: count("OCCUPIED"), icon: Users, color: "bg-blue-50 text-blue-600" },
    { label: "Maintenance", value: count("MAINTENANCE"), icon: Wrench, color: "bg-amber-50 text-amber-600" },
  ];

  return (
    <>
      <PageHeader
        title="Room Management"
        description="Manage rooms, rental prices and availability."
        action={
          <button onClick={openAdd} className="primary-button inline-flex items-center gap-2">
            <Plus size={18} /> Add New Room
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="dashboard-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">{item.label}</p>
                <div className={`rounded-xl p-3 ${item.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-gray-900">{item.value}</p>
            </div>
          );
        })}
      </div>

      <div className="dashboard-card mt-7 overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <FilterTabs<StatusFilter>
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "ALL", label: "All", count: list.length },
              { value: "AVAILABLE", label: "Available", count: count("AVAILABLE") },
              { value: "OCCUPIED", label: "Occupied", count: count("OCCUPIED") },
              { value: "MAINTENANCE", label: "Maintenance", count: count("MAINTENANCE") },
            ]}
          />
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room or tenant..."
              className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-emerald-600 lg:w-64"
            />
          </div>
        </div>

        {actionError && (
          <div className="p-5 pb-0">
            <ErrorAlert message={actionError} />
          </div>
        )}

        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5">
            <ErrorAlert message={error} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState title="No rooms found" description="Try another search or add a new room." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-6 py-4">Room</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Floor / Size</th>
                  <th className="px-6 py-4">Rent</th>
                  <th className="px-6 py-4">Tenant</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((room) => (
                  <tr key={room.id} className="transition hover:bg-gray-50">
                    <td className="px-6 py-4 font-semibold text-gray-900">Room {room.roomNumber}</td>
                    <td className="px-6 py-4 text-gray-600">
                      {room.roomType}
                      <span className="block text-xs text-gray-400">{room.capacity} person(s) · {room.kitchens} kitchen · {room.washrooms} washroom</span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {room.floor}
                      <span className="block text-xs text-gray-400">{room.size}</span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-900">{formatCurrency(room.rent)}</td>
                    <td className="px-6 py-4 text-gray-600">{room.tenantName ?? "—"}</td>
                    <td className="px-6 py-4">
                      <Badge value={room.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-1">
                        <button title="View details" onClick={() => setViewing(room)} className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700">
                          <Eye size={17} />
                        </button>
                        <button
                          title="Photos & videos"
                          onClick={() => setMediaRoom(room)}
                          className="inline-flex items-center gap-1 rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Images size={17} />
                          {room.media.length > 0 && <span className="text-xs font-semibold">{room.media.length}</span>}
                        </button>
                        <button title="Edit room" onClick={() => openEdit(room)} className="rounded-lg p-2 text-gray-500 hover:bg-blue-50 hover:text-blue-600">
                          <Pencil size={17} />
                        </button>
                        <button title="Delete room" onClick={() => handleDelete(room)} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600">
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <Modal
          title={editing ? `Edit Room ${editing.roomNumber}` : "Add New Room"}
          description="Enter room information below."
          onClose={() => setShowForm(false)}
          size="lg"
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Room Number *
                <input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} className={inputClass} placeholder="e.g. 101" />
              </label>
              <label className={labelClass}>
                Room Type *
                <select value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })} className={inputClass}>
                  <option>Single Room</option>
                  <option>Double Room</option>
                  <option>Family Room</option>
                  <option>Studio Room</option>
                </select>
              </label>
              <label className={labelClass}>
                Floor *
                <input required value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className={inputClass} placeholder="e.g. 1st Floor" />
              </label>
              <label className={labelClass}>
                Room Size *
                <input required value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className={inputClass} placeholder="e.g. 150 sq ft" />
              </label>
              <label className={labelClass}>
                Monthly Rent (BDT) *
                <input required type="number" min="1" value={form.rent} onChange={(e) => setForm({ ...form, rent: e.target.value })} className={inputClass} placeholder="8000" />
              </label>
              <label className={labelClass}>
                Capacity *
                <input required type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className={inputClass} />
              </label>
              <label className={labelClass}>
                Kitchens *
                <input required type="number" min="0" value={form.kitchens} onChange={(e) => setForm({ ...form, kitchens: e.target.value })} className={inputClass} />
              </label>
              <label className={labelClass}>
                Washrooms *
                <input required type="number" min="0" value={form.washrooms} onChange={(e) => setForm({ ...form, washrooms: e.target.value })} className={inputClass} />
              </label>
              <label className={labelClass}>
                Status
                <select
                  value={form.status}
                  disabled={form.status === "OCCUPIED"}
                  onChange={(e) => setForm({ ...form, status: e.target.value as RoomStatus })}
                  className={inputClass}
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  {form.status === "OCCUPIED" && <option value="OCCUPIED">Occupied</option>}
                </select>
                {form.status === "OCCUPIED" && (
                  <span className="mt-1 block text-xs text-gray-500">
                    End the tenancy from the Tenants page to free this room.
                  </span>
                )}
              </label>
            </div>
            <label className={labelClass}>
              Description
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} placeholder="Describe room facilities and features..." />
            </label>

            <ErrorAlert message={formError} />

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
              <button type="button" onClick={() => setShowForm(false)} className={secondaryButton}>
                Cancel
              </button>
              <SubmitButton loading={saving}>{editing ? "Save Changes" : "Create Room"}</SubmitButton>
            </div>
          </form>
        </Modal>
      )}

      {mediaRoom && (
        <MediaManager
          room={mediaRoom}
          onClose={() => setMediaRoom(null)}
          onChange={(media) => setData(list.map((r) => (r.id === mediaRoom.id ? { ...r, media } : r)))}
        />
      )}

      {viewing && (
        <Modal title={`Room ${viewing.roomNumber}`} onClose={() => setViewing(null)} size="sm">
          <div className="divide-y">
            <DetailRow label="Status"><Badge value={viewing.status} /></DetailRow>
            <DetailRow label="Type">{viewing.roomType}</DetailRow>
            <DetailRow label="Floor">{viewing.floor}</DetailRow>
            <DetailRow label="Size">{viewing.size}</DetailRow>
            <DetailRow label="Capacity">{viewing.capacity} person(s)</DetailRow>
            <DetailRow label="Kitchens">{viewing.kitchens}</DetailRow>
            <DetailRow label="Washrooms">{viewing.washrooms}</DetailRow>
            <DetailRow label="Monthly Rent">{formatCurrency(viewing.rent)}</DetailRow>
            {viewing.tenantName && (
              <DetailRow label="Tenant">
                {viewing.tenantName}
                {viewing.tenantPhone && <span className="block text-xs text-gray-500">{viewing.tenantPhone}</span>}
              </DetailRow>
            )}
          </div>
          <div className="mt-4 border-t pt-4">
            <p className="text-sm text-gray-500">Description</p>
            <p className="mt-2 text-sm text-gray-800">{viewing.description || "No description available."}</p>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function RoomsPage() {
  return (
    <DashboardLayout>
      <RoomsContent />
    </DashboardLayout>
  );
}
