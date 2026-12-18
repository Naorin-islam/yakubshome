"use client";

import DashboardLayout from "@/components/DashboardLayout";
import { PasswordForm, ProfileForm } from "@/components/AccountForms";
import { PageHeader } from "@/components/ui";

/** Owner and admin profile. Tenants have their own at /tenant/profile. */
export default function ProfilePage() {
  return (
    <DashboardLayout>
      <PageHeader title="My Profile" description="Change your picture, login details, contact details and password." />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ProfileForm />
        <PasswordForm />
      </div>
    </DashboardLayout>
  );
}
