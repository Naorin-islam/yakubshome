"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BedDouble } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import RoomCard from "@/components/RoomCard";
import {
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatCurrency, todayISO } from "@/lib/format";
import { applicationService, roomService, tenantService } from "@/services";
import type { PublicRoom } from "@/types";

function ApplyModal({ room, onClose }: { room: PublicRoom; onClose: () => void }) {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState({
    nidNumber: user?.nidNumber ?? "",
    occupation: "",
    familyMembers: "1",
    moveInDate: todayISO(),
    message: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await applicationService.apply({
        ...form,
        roomId: room.id,
        familyMembers: Number(form.familyMembers),
      });
      router.push("/tenant/applications");
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={`Apply for Room ${room.roomNumber}`} description={`${room.roomType} · ${formatCurrency(room.rent)}/month`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            NID Number *
            <input required value={form.nidNumber} onChange={(e) => setForm({ ...form, nidNumber: e.target.value })} className={inputClass} placeholder="10, 13 or 17 digits" />
          </label>
          <label className={labelClass}>
            Occupation *
            <input required value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} className={inputClass} placeholder="e.g. Student, Engineer" />
          </label>
          <label className={labelClass}>
            Number of People *
            <input required type="number" min="1" max={room.capacity} value={form.familyMembers} onChange={(e) => setForm({ ...form, familyMembers: e.target.value })} className={inputClass} />
          </label>
          <label className={labelClass}>
            Move-in Date *
            <input required type="date" min={todayISO()} value={form.moveInDate} onChange={(e) => setForm({ ...form, moveInDate: e.target.value })} className={inputClass} />
          </label>
        </div>
        <label className={labelClass}>
          Message to Owner
          <textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputClass} placeholder="Tell the owner a little about yourself" />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Submit Application</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function RoomsContent() {
  const { data, loading, error } = useApi(async () => {
    const [rooms, tenancy] = await Promise.all([roomService.available(), tenantService.mine()]);
    return { rooms, tenancy };
  });
  const [applying, setApplying] = useState<PublicRoom | null>(null);

  return (
    <>
      <PageHeader title="Available Rooms" description="Browse rooms that are open for rent and apply online." />

      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorAlert message={error} />
      ) : data.tenancy ? (
        <div className="dashboard-card p-6 text-sm text-gray-600">
          You are currently renting Room {data.tenancy.roomNumber}. You can apply for another room after your current tenancy ends.
        </div>
      ) : data.rooms.length === 0 ? (
        <div className="dashboard-card">
          <EmptyState title="No rooms available right now" description="Please check back later." />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.rooms.map((room) => (
            <RoomCard key={room.id} room={room}>
              <button onClick={() => setApplying(room)} className="primary-button mt-5 inline-flex items-center justify-center gap-2">
                <BedDouble size={16} /> Apply Now
              </button>
            </RoomCard>
          ))}
        </div>
      )}

      {applying && <ApplyModal room={applying} onClose={() => setApplying(null)} />}
    </>
  );
}

export default function TenantRoomsPage() {
  return (
    <DashboardLayout role="TENANT">
      <RoomsContent />
    </DashboardLayout>
  );
}
