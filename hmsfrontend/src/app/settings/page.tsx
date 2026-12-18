"use client";

import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  ErrorAlert,
  Loading,
  PageHeader,
  SubmitButton,
  SuccessAlert,
  inputClass,
  labelClass,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { settingsService } from "@/services";
import type { Settings } from "@/types";

function PropertySettings() {
  const { data, loading, error } = useApi(settingsService.get);
  if (loading) return <div className="dashboard-card"><Loading /></div>;
  if (!data) return <ErrorAlert message={error} />;
  return <PropertySettingsForm initial={data} />;
}

function PropertySettingsForm({ initial }: { initial: Settings }) {
  const { updatePropertyName } = useAuth();
  const [form, setForm] = useState<Settings>(initial);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      setSaving(true);
      const saved = await settingsService.update(form);
      setForm(saved);
      updatePropertyName(saved.propertyName);
      setSuccess("Settings saved. New rates apply to bills generated from now on.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="dashboard-card space-y-4 p-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Property & Billing</h2>
        <p className="mt-1 text-sm text-gray-500">Shown to tenants and used when generating bills.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Property Name
          <input required value={form.propertyName} onChange={(e) => setForm({ ...form, propertyName: e.target.value })} className={inputClass} />
        </label>
        <label className={labelClass}>
          Contact Phone
          <input value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} className={inputClass} placeholder="Shown on the homepage and to tenants" />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Property Address
          <input value={form.propertyAddress} onChange={(e) => setForm({ ...form, propertyAddress: e.target.value })} className={inputClass} />
        </label>
        <label className={labelClass}>
          Electricity Rate (BDT per unit)
          <input type="number" min="0" step="0.01" required value={form.electricityUnitRate} onChange={(e) => setForm({ ...form, electricityUnitRate: Number(e.target.value) })} className={inputClass} />
        </label>
        <label className={labelClass}>
          Bill Due Day of Month
          <input type="number" min="1" max="28" required value={form.billDueDay} onChange={(e) => setForm({ ...form, billDueDay: Number(e.target.value) })} className={inputClass} />
        </label>
      </div>
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <SubmitButton loading={saving}>Save Settings</SubmitButton>
    </form>
  );
}

export default function SettingsPage() {
  return (
    <DashboardLayout>
      <PageHeader title="Settings" description="Manage property information and billing rules." />
      <PropertySettings />
    </DashboardLayout>
  );
}
