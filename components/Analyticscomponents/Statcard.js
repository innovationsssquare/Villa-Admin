import React from "react";
import Image from "next/image"
import Dash1 from "@/public/Asset/Dash1.png"
import Dash2 from "@/public/Asset/Dash2.png"
import Dash3 from "@/public/Asset/Dash3.png"
import Dash4 from "@/public/Asset/Dash4.png"
const Statcard = () => {
  return (
    <div className=" overflow-auto ">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-start gap-3 shadow-sm">
          <div className="w-14 h-14 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
            <Image
              src={Dash1}
              alt="Product Sellers"
              className="object-contain w-10 h-10"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-400">Product Sellers</p>
            <p className="text-2xl font-bold text-[#1E293B] dark:text-white">2,452</p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-start gap-3 shadow-sm">
          <div className="w-14 h-14 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
            <Image
              src={Dash2}
              alt="Product Sellers"
              className="object-contain w-10 h-10"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-400">
              Service Providers
            </p>
            <p className="text-2xl font-bold text-[#1E293B] dark:text-white">7,867</p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-start gap-3 shadow-sm">
          <div className="w-14 h-14 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
            <Image
              src={Dash3}
              alt="Product Sellers"
              className="object-contain w-10 h-10"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-400">
              Pending Approvals
            </p>
            <p className="text-2xl font-bold text-[#1E293B] dark:text-white">146</p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-start gap-3 shadow-sm">
          <div className="w-14 h-14 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
            <Image
              src={Dash4}
              alt="Product Sellers"
              className="object-contain w-10 h-10"
            />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-600 dark:text-neutral-400">
              Rejected Profiles
            </p>
            <p className="text-2xl font-bold text-[#1E293B] dark:text-white">55</p>
          </div>
        </div>
      </div>

      
    </div>
  );
};

export default Statcard;
