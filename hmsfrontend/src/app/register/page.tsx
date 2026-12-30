
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, User, Mail, Phone, Lock } from "lucide-react";
import { z } from "zod";
import AuthTopBar from "@/components/AuthTopBar";
import { useAuth } from "@/context/AuthContext";

const registerSchema = z.object({
  name: z.string().min(3, "Name must contain at least 3 characters"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().regex(
    /^01[3-9]\d{8}$/,
    "Enter a valid Bangladesh mobile number"
  ),
  password: z.string().min(8, "Password must contain at least 8 characters"),
  confirmPassword: z.string(),
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  }
);

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const validation = registerSchema.safeParse(form);

    if (!validation.success) {
      setError(validation.error.issues[0].message);
      return;
    }

    try {
      setLoading(true);

      const { name, email, phone, password } = validation.data;

      const user = await register({ name, email, phone, password });

      if (user.role === "TENANT") {
        router.push("/tenant/dashboard");
      } else {
        setError("Unexpected account role.");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Registration failed";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-(--background) px-4 pb-10 pt-24">
      <AuthTopBar />
      <div className="auth-card w-full max-w-xl rounded-3xl bg-white p-8 shadow-xl md:p-12">

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Building2 size={30} />
          </div>

          <h1 className="text-2xl font-bold text-gray-900">
            Create Tenant Account
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Register to apply for a room in our property.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="stagger space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium">
              Full Name
            </label>
            <div className="flex items-center rounded-xl border px-4">
              <User size={18} className="text-gray-400" />
              <input
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-3 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Email Address
            </label>
            <div className="flex items-center rounded-xl border px-4">
              <Mail size={18} className="text-gray-400" />
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="example@email.com"
                className="w-full px-3 py-3 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Phone Number
            </label>
            <div className="flex items-center rounded-xl border px-4">
              <Phone size={18} className="text-gray-400" />
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3 py-3 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Password
            </label>
            <div className="flex items-center rounded-xl border px-4">
              <Lock size={18} className="text-gray-400" />
              <input
                type="password"
                value={form.password}
                onChange={(e) => updateField("password", e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3 py-3 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Confirm Password
            </label>
            <div className="flex items-center rounded-xl border px-4">
              <Lock size={18} className="text-gray-400" />
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(e) =>
                  updateField("confirmPassword", e.target.value)
                }
                placeholder="Confirm your password"
                className="w-full px-3 py-3 outline-none"
                required
              />
            </div>
          </div>

          {error && (
            <p key={error} role="alert" className="shake rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="primary-button w-full py-3 disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Sign In
          </Link>
        </p>

        <p className="mt-5 text-center text-xs text-gray-400">
          Registration is for tenants only. Owner accounts
          are created separately.
        </p>
      </div>
    </main>
  );
}
