"use client";
import React, { useEffect } from "react";
import Image from "next/image";
import Dash1 from "@/public/Asset/Dash1.png";
import Dash2 from "@/public/Asset/Dash2.png";
import Dash3 from "@/public/Asset/Dash3.png";
import Dash4 from "@/public/Asset/Dash4.png";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllSellarscount } from "@/lib/Redux/Slices/sellarSlice";
import { Skeleton } from "@/components/ui/skeleton";

const Statcard = () => {
  const { count, loadingcount, counterror } = useSelector(
    (state) => state.sellar
  );
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(fetchAllSellarscount());
  }, [dispatch]);

  // Default data if the loading state is active
  const data = {
    productSellers: count?.totalProperties || 0,
    serviceProviders: count?.pendingProperties || 0,
    pendingApprovals: count?.approvedProperties || 0,
    rejectedProfiles: count?.rejectedProperties || 0,
  };

  return (
    <div className="overflow-auto">
      {/* Compact Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Total Properties */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
           {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />: <Image
              src={Dash1}
              alt="Total Properties"
              className="object-contain w-7 h-7"
            />}
          </div>
          <div className="min-w-0">
            {loadingcount ? (
              <>
                <Skeleton className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                <Skeleton className="h-6 w-12 mt-1.5 bg-slate-200 dark:bg-slate-700 rounded" />
              </>
            ) : (
              <>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Total Properties
                </p>

                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.productSellers}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Pending Properties */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
           {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />:  <Image
              src={Dash2}
              alt="Pending Properties"
              className="object-contain w-7 h-7"
            />}
          </div>
          <div className="min-w-0">
            {loadingcount ? (
              <>
                <Skeleton className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                <Skeleton className="h-6 w-12 mt-1.5 bg-slate-200 dark:bg-slate-700 rounded" />
              </>
            ) : (
              <>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                 Pending Properties
                </p>
                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.serviceProviders}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Approved Properties */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
            {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />:  <Image
              src={Dash3}
              alt="Approved Properties"
              className="object-contain w-7 h-7"
            />}
          </div>
          <div className="min-w-0">
            {loadingcount ? (
              <>
                <Skeleton className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                <Skeleton className="h-6 w-12 mt-1.5 bg-slate-200 dark:bg-slate-700 rounded" />
              </>
            ) : (
              <>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                 Approved Properties
                </p>
                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.pendingApprovals}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Rejected Properties */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
             {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />: <Image
              src={Dash4}
              alt="Rejected Properties"
              className="object-contain w-7 h-7"
            />}
          </div>
          <div className="min-w-0">
            {loadingcount ? (
              <>
                <Skeleton className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
                <Skeleton className="h-6 w-12 mt-1.5 bg-slate-200 dark:bg-slate-700 rounded" />
              </>
            ) : (
              <>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Rejected Properties
                </p>
                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.rejectedProfiles}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Statcard;
