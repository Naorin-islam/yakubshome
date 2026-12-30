"use client";

import { Moon, Sun } from "lucide-react";

/** Sliding day/night switch. Remembers the choice in this browser. */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle(button: HTMLElement) {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => {
      root.dataset.theme = next;
    };
    // The new theme spreads over the page in a circle from this switch.
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const { left, top, width, height } = button.getBoundingClientRect();
      root.style.setProperty("--sweep-x", `${left + width / 2}px`);
      root.style.setProperty("--sweep-y", `${top + height / 2}px`);
      document.startViewTransition(apply);
    } else {
      apply();
    }
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage is blocked: the choice lasts until the page is reloaded.
    }
  }

  // CSS moves the knob, so it is in the right place before React loads.
  return (
    <button
      type="button"
      onClick={(e) => toggle(e.currentTarget)}
      aria-label="Switch between day and night mode"
      title="Switch between day and night mode"
      className={`relative inline-flex h-10 w-[76px] shrink-0 items-center rounded-full border border-amber-300 bg-amber-50 p-1 transition-colors duration-300 hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-gray-200 dark:bg-gray-100 dark:hover:border-gray-400 ${className}`}
    >
      <span
        aria-hidden
        className="absolute left-1 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-amber-300 shadow-md transition-all duration-300 motion-reduce:transition-none dark:left-[38px] dark:bg-indigo-500"
      />
      <span className="relative flex h-8 w-8 items-center justify-center text-black dark:text-gray-500">
        <Sun size={18} />
      </span>
      <span className="relative ml-auto flex h-8 w-8 items-center justify-center text-gray-500 dark:text-white">
        <Moon size={18} />
      </span>
    </button>
  );
}
