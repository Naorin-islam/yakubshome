import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

/** Top corners of the login and register pages: homepage link and theme. */
export default function AuthTopBar() {
  return (
    <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4 md:px-8 md:py-6">
      <Link
        href="/"
        className="group inline-flex items-center gap-3 rounded-full border border-gray-200 bg-white py-1 pl-1 pr-5 text-sm font-semibold text-gray-800 shadow-sm transition hover:border-emerald-600 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-700 text-white transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none">
          <ArrowLeft size={17} />
        </span>
        Back to homepage
      </Link>
      <ThemeToggle />
    </div>
  );
}
