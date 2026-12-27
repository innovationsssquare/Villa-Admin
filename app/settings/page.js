import { ChevronRight, ShieldCheck, KeyRound, Building2, WalletCards, List, Megaphone, Sparkles, Workflow, Bot } from "lucide-react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";

const ADMIN_CONSOLE_LINKS = [
  {
    href: "/agent",
    label: "Supervised AI Agent & Approvals",
    description: "Run multi-step workflows, review Approval Inbox, and configure AI limits",
    icon: Bot,
  },
  {
    href: "/automation",
    label: "Workflow Automation & Reminders",
    description: "Configure SLA deadlines, reminders, dry-run previews & daily briefing schedule",
    icon: Workflow,
  },
  {
    href: "/property-owner",
    label: "Host KYC & Verification Settings",
    description: "Manage property owner documents and account verification workflows",
    icon: Building2,
  },
  {
    href: "/payouts",
    label: "RazorpayX Settlement & Withdrawal Settings",
    description: "Configure payout execution, auto-settlement, and host bank ledger",
    icon: WalletCards,
  },
  {
    href: "/categories",
    label: "Categories & Locations Taxonomy",
    description: "Manage stay categories, destinations, and map coordinates",
    icon: List,
  },
  {
    href: "/announcements",
    label: "Host Announcements & Offers",
    description: "Configure broadcast alerts and promotional campaigns",
    icon: Megaphone,
  },
  {
    href: "/hero-banner",
    label: "Festival & Hero Banner Themes",
    description: "Configure seasonal storefront themes and banners",
    icon: Sparkles,
  },
];

export default function SettingsPage() {
  return (
    <ScrollArea className="h-[calc(100vh-44px)] pb-14 bg-gray-50 dark:bg-[#0F172A] text-neutral-900 dark:text-neutral-100 transition-colors">
      <div className="w-full max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        <div className="rounded-xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100 mb-1">
            Admin Console Settings
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
            Navigate directly to active platform configuration and governance consoles.
          </p>

          <div className="space-y-3">
            {ADMIN_CONSOLE_LINKS.map((item) => (
              <SettingsItem
                key={item.href}
                href={item.href}
                label={item.label}
                description={item.description}
                icon={item.icon}
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Security & Session Policy
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 mb-1">
                <KeyRound className="h-3.5 w-3.5 text-[#1E293B] dark:text-slate-200" />
                JWT & Rotating Refresh Sessions
              </div>
              <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Admin routes verify HS256 signatures and expiry server-side with automatic HttpOnly refresh token rotation.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900/60">
              <div className="flex items-center gap-2 font-semibold text-neutral-800 dark:text-neutral-200 mb-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Google Whitelist Access
              </div>
              <p className="text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Staff Google SSO access and SuperAdmin privileges are controlled via server allowlists and active DB role flags.
              </p>
            </div>
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}

function SettingsItem({ href, label, description, icon: Icon }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors group"
    >
      <div className="flex items-start gap-3">
        {Icon && (
          <Icon className="h-5 w-5 text-slate-500 group-hover:text-[#1E293B] dark:group-hover:text-white mt-0.5 shrink-0 transition-colors" />
        )}
        <div>
          <span className="text-slate-900 dark:text-slate-200 text-sm font-medium group-hover:text-[#1E293B] dark:group-hover:text-white transition-colors block">
            {label}
          </span>
          {description && (
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
              {description}
            </span>
          )}
        </div>
      </div>
      <ChevronRight className="h-5 w-5 text-slate-400 dark:text-slate-500 group-hover:text-[#1E293B] dark:group-hover:text-white transition-colors shrink-0" />
    </Link>
  );
}
