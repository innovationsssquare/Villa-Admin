"use client";

import React from "react";
import NotificationSheet from "./notification-sheet";
import GlobalSearchDialog from "./GlobalSearchDialog";
import AskVillaAiDialog from "./AskVillaAiDialog";
import ThemeToggle from "@/components/ThemeToggle";
import { MobileSidenavDrawer } from "./Sidenav";
import { PanelLeft } from "lucide-react";

const Nav = () => {
  const triggerSidebarHover = (open) => {
    window.dispatchEvent(
      new CustomEvent("villa-admin-sidebar-peek", { detail: { open } })
    );
  };

  const toggleSidebarPin = () => {
    window.dispatchEvent(new CustomEvent("villa-admin-sidebar-toggle-pin"));
  };

  return (
    <header className="h-11 shrink-0 border-b flex items-center justify-between px-3 sm:px-4 sticky top-0 z-40 bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700/80 transition-colors duration-200">
      <div className="flex items-center gap-2">
        <MobileSidenavDrawer />
        <button
          type="button"
          onMouseEnter={() => triggerSidebarHover(true)}
          onClick={toggleSidebarPin}
          aria-label="Toggle or reveal navigation sidebar"
          title="Hover edge to peek sidebar or click to pin"
          className="hidden md:inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-colors cursor-pointer"
        >
          <PanelLeft className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Menu</span>
        </button>
      </div>
      <div className="flex items-center gap-2">
        <GlobalSearchDialog />
        <AskVillaAiDialog />
        <ThemeToggle compact />
        <NotificationSheet />
      </div>
    </header>
  );
};

export default Nav;
