"use client";
import React, { useEffect } from "react";
import Image from "next/image";
import Dash1 from "@/public/Asset/Dash1.png";
import Dash2 from "@/public/Asset/Dash2.png";
import Dash3 from "@/public/Asset/Dash3.png";
import Dash4 from "@/public/Asset/Dash4.png";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllownerscount } from "@/lib/Redux/Slices/ownerSlice";
import { Skeleton } from "@/components/ui/skeleton";

const Ownerstats = () => {
  const { count, loadingcount, counterror } = useSelector(
    (state) => state.owner
  );
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(fetchAllownerscount());
  }, [dispatch]);

  // Default data if the loading state is active
  const data = {
    productSellers: count?.totalOwners || 0,
    serviceProviders: count?.verifiedOwners || 0,
    pendingApprovals: count?.notVerifiedOwners || 0,
  };

  return (
    <div className="overflow-auto">
      {/* Compact Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Total Owners */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
           {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />: <Image
              src={Dash1}
              alt="Total Owners"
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
                Total Owners
                </p>

                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.productSellers}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Verified Owners */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
           {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />:  <Image
              src={Dash2}
              alt="Verified Owners"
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
                Verified Owners
                </p>
                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.serviceProviders}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Not Verified Owners */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 shadow-2xs rounded-xl p-3 flex items-center gap-3 transition-colors">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/80 flex items-center justify-center shrink-0">
            {loadingcount?<Skeleton className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-lg" />:  <Image
              src={Dash3}
              alt="Not Verified Owners"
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
                 Not Verified Owners
                </p>
                <p className="text-lg font-bold text-[#1E293B] dark:text-white tabular-nums leading-tight">
                  {data?.pendingApprovals}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Ownerstats;
