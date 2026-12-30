
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff, Lock, Mail } from "lucide-react";
import AuthTopBar from "@/components/AuthTopBar";
import { useAuth } from "@/context/AuthContext";
import { homeFor } from "@/components/DashboardLayout";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email or username"),
  password: z.string().min(1, "Enter your password"),
});

export default function LoginPage() {
  const router = useRouter();
  const { login, propertyName } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const validation = loginSchema.safeParse({
      email,
      password,
    });

    if (!validation.success) {
      setError(validation.error.issues[0].message);
      return;
    }

    try {
      setLoading(true);

      const user = await login(validation.data);

      router.push(homeFor(user.role));
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Login failed";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-(--background) px-4 pb-10 pt-24">
      <AuthTopBar />
      <div className="auth-card grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">

        <div className="auth-panel relative isolate hidden flex-col justify-between overflow-hidden bg-emerald-800 p-12 text-white md:flex">
          <div>
            <Building2 size={42} />
            <h1 className="mt-8 text-3xl font-bold">
              {propertyName}
            </h1>
            <p className="mt-4 leading-7 text-emerald-100">
              A smarter way to manage your home,
              tenants, rental payments and utility bills.
            </p>
          </div>

          <p className="text-sm text-emerald-200">
            Property Management System
          </p>
        </div>

        <div className="p-8 md:p-12">
          <div className="mb-8">
            <div className="mb-4 inline-flex rounded-xl bg-emerald-50 p-3 text-emerald-700 md:hidden">
              <Building2 size={28} />
            </div>

            <h2 className="text-2xl font-bold text-gray-900">
              Welcome Back
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Login to your {propertyName} account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="stagger space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Email or Username
              </label>

              <div className="flex items-center rounded-xl border px-4 focus-within:border-emerald-600">
                <Mail size={18} className="text-gray-400" />
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email or username"
                  className="w-full bg-transparent px-3 py-3 outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Password
              </label>

              <div className="flex items-center rounded-xl border px-4 focus-within:border-emerald-600">
                <Lock size={18} className="text-gray-400" />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-transparent px-3 py-3 outline-none"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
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
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-gray-500">
            New tenant?{" "}
            <Link
              href="/register"
              className="font-semibold text-emerald-700 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
