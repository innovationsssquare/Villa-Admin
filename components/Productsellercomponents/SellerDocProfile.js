"use client";

import Link from "next/link";
import {
  Store,
  MapPin,
  Mail,
  Phone,
  ChevronRight,
  Package,
  Wallet,
  CreditCard,
  Gift,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import RevenueOverview from "../Analyticscomponents/revenue-overview";
import RevenueCommission from "../revenuecomponent/revenue-commission-card";
import ProductTable from "./product-table";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import {
  fetchSellaranalytics,
  fetchSellarprofile,
} from "@/lib/Redux/Slices/sellarSlice";
import { Banknote, Landmark, Users } from "lucide-react";
import Documents from "./document-verification";
import { Skeleton } from "@/components/ui/skeleton";
import { sanitizeExternalHttpUrl } from "@/lib/urlUtils";

export default function SellerDocProfile() {
  const params = useParams();
  const { props } = params;
  const { profile, loadingprofile, profileerror } = useSelector(
    (state) => state.sellar
  );

  const { analytics, loadinganalytics, analyticserror } = useSelector(
    (state) => state.sellar
  );
  const data = analytics?.[props];

  const dispatch = useDispatch();

  useEffect(() => {
    if (!props) return;
    dispatch(fetchSellarprofile(props));
    dispatch(fetchSellaranalytics(props));
  }, [dispatch, props]);

  const safeWebsiteUrl = sanitizeExternalHttpUrl(profile?.CompanyId?.BussinessWebsite);

  return (
    <>
      {loadingprofile ? (
        <div className="h-screen flex justify-center items-center w-full">
          <span className="loader2"></span>
        </div>
      ) : (
        <div className="w-full p-4 mx-auto">
          <Card className="mb-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] transition-colors">
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row items-start gap-6 relative">
                <div className="w-full md:w-44 h-44 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md flex justify-center items-center shrink-0">
                  <Store className="h-16 w-16 text-[#1E293B] dark:text-slate-200" />
                </div>

                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <h1 className="text-lg font-bold mb-1 text-gray-900 dark:text-white">
                      {profile?.BussinessName}
                    </h1>
                  </div>

                  {safeWebsiteUrl && (
                    <a
                      href={safeWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1E293B] dark:text-slate-200 text-sm flex items-center hover:underline mb-2"
                    >
                      {profile?.CompanyId?.BussinessWebsite}
                      <ChevronRight className="h-3 w-3 ml-1" />
                    </a>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-start text-sm">
                      <MapPin className="h-4 w-4 text-gray-400 dark:text-neutral-500 mr-2 mt-0.5 shrink-0" />
                      <span className="text-gray-700 dark:text-neutral-300">
                        {profile?.CompanyId?.Address?.City}
                      </span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Mail className="h-4 w-4 text-gray-400 dark:text-neutral-500 mr-2 shrink-0" />
                      <span className="text-gray-700 dark:text-neutral-300">
                        {profile?.CompanyId?.BussinessEmail}
                      </span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 text-gray-400 dark:text-neutral-500 mr-2 shrink-0" />
                      <span className="text-gray-700 dark:text-neutral-300">
                        {profile?.CompanyId?.BussinessNumber}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="w-full mx-auto  ">
                  <h1 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">Revenue Overview</h1>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {loadinganalytics ? (
                      // Skeleton loading state
                      <>
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden">
                          <CardContent className="p-6 relative">
                            <div className="absolute top-6 right-6">
                              <Skeleton className="h-11 w-11 rounded-md" />
                            </div>
                            <div className="pt-2">
                              <Skeleton className="h-4 w-24 mb-3" />
                              <Skeleton className="h-8 w-20" />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden">
                          <CardContent className="p-6 relative">
                            <div className="absolute top-6 right-6">
                              <Skeleton className="h-11 w-11 rounded-md" />
                            </div>
                            <div className="pt-2">
                              <Skeleton className="h-4 w-24 mb-3" />
                              <Skeleton className="h-8 w-20" />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden">
                          <CardContent className="p-6 relative">
                            <div className="absolute top-6 right-6">
                              <Skeleton className="h-11 w-11 rounded-md" />
                            </div>
                            <div className="pt-2">
                              <Skeleton className="h-4 w-24 mb-3" />
                              <Skeleton className="h-8 w-20" />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden">
                          <CardContent className="p-6 relative">
                            <div className="absolute top-6 right-6">
                              <Skeleton className="h-11 w-11 rounded-md" />
                            </div>
                            <div className="pt-2">
                              <Skeleton className="h-4 w-24 mb-3" />
                              <Skeleton className="h-8 w-20" />
                            </div>
                          </CardContent>
                        </Card>
                      </>
                    ) : (
                      // Actual content
                      <>
                        {/* Total Products Card */}
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden py-0 h-32 transition-colors">
                          <CardContent className="p-4 relative">
                            <div className="absolute top-2 right-2 bg-gray-100 dark:bg-neutral-800 p-2 border border-gray-300 dark:border-neutral-700 rounded-md">
                              <Landmark className="h-4 w-4 text-gray-700 dark:text-neutral-300" />
                            </div>
                            <div className="pt-6">
                              <p className="text-gray-500 dark:text-neutral-400 text-xs">
                                Total Products
                              </p>
                              <h2 className="text-xl font-bold mt-1 text-gray-900 dark:text-white">
                                {" "}
                                {data?.summary?.totalProducts}
                              </h2>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Revenue Card */}
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden py-0 h-32 transition-colors">
                          <CardContent className="p-4 relative">
                            <div className="absolute top-2 right-2 bg-gray-100 dark:bg-neutral-800 p-2 border border-gray-300 dark:border-neutral-700 rounded-md">
                              <Wallet className="h-4 w-4 text-gray-700 dark:text-neutral-300" />
                            </div>
                            <div className="pt-6">
                              <p className="text-gray-500 dark:text-neutral-400 text-xs">Revenue</p>
                              <h2 className="text-xl font-bold mt-1 text-gray-900 dark:text-white">
                                {" "}
                                ₹ {data?.summary?.totalRevenue?.toFixed(2)}
                              </h2>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Commission Card */}
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden py-0 h-32 transition-colors">
                          <CardContent className="p-4 relative">
                            <div className="absolute top-2 right-2 bg-gray-100 dark:bg-neutral-800 p-2 border border-gray-300 dark:border-neutral-700 rounded-md">
                              <Banknote className="h-4 w-4 text-gray-700 dark:text-neutral-300" />
                            </div>
                            <div className="pt-6">
                              <p className="text-gray-500 dark:text-neutral-400 text-xs">
                                Commission
                              </p>
                              <h2 className="text-xl font-bold mt-1 text-gray-900 dark:text-white">
                                {" "}
                                ₹ {data?.summary?.totalCommission?.toFixed(2)}
                              </h2>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Customers Card */}
                        <Card className="border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] rounded-lg overflow-hidden py-0 h-32 transition-colors">
                          <CardContent className="p-4 relative">
                            <div className="absolute top-2 right-2 bg-gray-100 dark:bg-neutral-800 p-2 border border-gray-300 dark:border-neutral-700 rounded-md">
                              <Users className="h-4 w-4 text-gray-700 dark:text-neutral-300" />
                            </div>
                            <div className="pt-6">
                              <p className="text-gray-500 dark:text-neutral-400 text-xs">Orders</p>
                              <h2 className="text-xl font-bold mt-1 text-gray-900 dark:text-white">
                                {data?.summary?.totalOrders}
                              </h2>
                            </div>
                          </CardContent>
                        </Card>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* <Card className="border border-gray-200">
            <CardContent className="p-6">
              <h2 className="text-lg font-medium mb-4">About & Description</h2>
              <div className="space-y-4 text-gray-700">
                <p>{sellerData.description}</p>
                <p>{sellerData.description}</p>
              </div>
            </CardContent>
          </Card> */}

          <div className="grid grid-cols-1 lg:grid-cols-1 gap-4 items-stretch py-4">
            {loadingprofile ? (
              <div className="p-4">
                <p className="text-sm text-gray-500">Loading documents...</p>
                {/* You can replace the above with a skeleton loader if you want */}
              </div>
            ) : (
              <Documents document={profile?.CompanyId?.Documents}  id={profile?._id}/>
            )}
          </div>
        </div>
      )}
    </>
  );
}
