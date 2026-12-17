"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";

export default function ThemeToggle({ className = "", compact = false }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={`h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800/60 flex items-center justify-center opacity-60 ${className}`}
      />
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      type="button"
      className={`relative group flex items-center justify-center h-7 px-2 rounded-md border transition-colors duration-200 cursor-pointer ${
        isDark
          ? "bg-[#0F172A]/80 hover:bg-slate-800 border-slate-700 text-slate-200 hover:text-white hover:border-slate-600"
          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 hover:text-[#1E293B] hover:border-slate-300"
      } ${className}`}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
    >
      <div className="relative w-3.5 h-3.5 flex items-center justify-center">
        {isDark ? (
          <Moon className="w-3.5 h-3.5 text-slate-200" />
        ) : (
          <Sun className="w-3.5 h-3.5 text-[#1E293B]" />
        )}
      </div>

      {!compact && (
        <span className="hidden lg:inline-block ml-1.5 text-xs font-medium select-none text-slate-700 dark:text-slate-300">
          {isDark ? "Dark" : "Light"}
        </span>
      )}
    </button>
  );
}
