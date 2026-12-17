"use client";

import Image from "next/image";
import Logo from "@/public/Asset/applogo.png";
import LogoDark from "@/public/Asset/applogodark.png";
import { AdminLoginForm } from "@/components/Logincomponents/responsive-auth-modal";
import { Sparkles } from "lucide-react";

export default function SignInPage() {
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle Background Lighting */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-slate-400/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-slate-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-md w-full relative z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center justify-center mb-6 text-center">
          <Image
            src={LogoDark}
            alt="The Villa Camp Admin"
            width={180}
            height={42}
            className="h-9 w-auto object-contain"
            priority
          />
          <span className="text-[11px] font-semibold tracking-widest text-slate-300 uppercase mt-2">
            Admin Portal
          </span>
        </div>


        {/* Card */}
        <div className="bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-xl rounded-3xl p-7 shadow-2xl border border-white/20 dark:border-slate-700">
          <AdminLoginForm />
        </div>

        {/* Bottom Credits */}
        <div className="mt-6 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} The Villa Camp & Resort. All rights reserved.
        </div>
      </div>
    </div>
  );
}
