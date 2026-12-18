"use client";

import DashboardLayout from "@/components/DashboardLayout";
import { PasswordForm, ProfileForm } from "@/components/AccountForms";
import { PageHeader } from "@/components/ui";

export default function TenantProfilePage() {
  return (
    <DashboardLayout role="TENANT">
      <PageHeader title="My Profile" description="Change your picture, contact details and password." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ProfileForm />
        <PasswordForm />
      </div>
    </DashboardLayout>
  );
}
