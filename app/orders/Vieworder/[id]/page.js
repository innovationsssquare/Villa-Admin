"use client";

import React, { useEffect } from "react";
import { MapPin, Mail, Phone, ChevronLeft, PackageOpen } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDispatch, useSelector } from "react-redux";
import { fetchordersbyid } from "@/lib/Redux/Slices/orderSlice";
import { useParams, useRouter } from "next/navigation";

function formatOrderDate(value) {
  if (!value) return "N/A";
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

const Page = () => {
  const { orderdata, orderloading, ordererror } = useSelector(
    (state) => state.order
  );
  const dispatch = useDispatch();
  const router = useRouter();
  const params = useParams();
  const id = params?.id;

  useEffect(() => {
    if (id) {
      dispatch(fetchordersbyid(id));
    }
  }, [dispatch, id]);

  if (orderloading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-44px)] bg-gray-50 dark:bg-[#0F172A]">
        <span className="loader2"></span>
      </div>
    );
  }

  if (ordererror || !orderdata) {
    return (
      <div className="flex flex-col justify-center items-center gap-3 h-[calc(100vh-44px)] bg-gray-50 dark:bg-[#0F172A] text-neutral-600 dark:text-neutral-400 p-6">
        <PackageOpen className="h-10 w-10 text-neutral-400" />
        <p className="text-sm font-medium">
          {typeof ordererror === "string" && ordererror
            ? ordererror
            : "Order details unavailable for this reference."}
        </p>
        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center gap-1 text-sm font-medium text-[#1E293B] dark:text-slate-200 hover:underline cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Orders
        </button>
      </div>
    );
  }

  const customerName =
    orderdata?.userId?.name ||
    orderdata?.customerName ||
    orderdata?.billingAddress?.name ||
    "Guest";
  const customerEmail =
    orderdata?.userId?.email ||
    orderdata?.email ||
    orderdata?.billingAddress?.email ||
    "";
  const customerPhone =
    orderdata?.userId?.phone ||
    orderdata?.phone ||
    orderdata?.billingAddress?.phone ||
    "";
  const items = Array.isArray(orderdata?.items)
    ? orderdata.items
    : Array.isArray(orderdata?.products)
    ? orderdata.products
    : [];
  const address = orderdata?.shippingAddress || orderdata?.billingAddress || null;
  const orderRef = orderdata?.orderId || orderdata?._id || id;

  return (
    <ScrollArea className="h-[calc(100vh-44px)] pb-14 bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-7xl mx-auto p-4 w-full space-y-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Orders
        </button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Left Column */}
          <div className="md:col-span-2 space-y-4">
            <div className="bg-white dark:bg-[#1E293B] rounded-xl p-4 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="space-y-1.5">
                  <h2 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                    #{orderRef}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Placed: {formatOrderDate(orderdata?.createdAt)} • Status:{" "}
                    <span className="font-semibold capitalize text-[#1E293B] dark:text-slate-100">
                      {orderdata?.status || "pending"}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl p-6 border border-gray-200 dark:border-neutral-800 shadow-sm">
              <h3 className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider mb-4">
                ORDER ITEMS
              </h3>

              {items.length > 0 ? (
                <div className="divide-y divide-gray-200 dark:divide-neutral-800">
                  {items.map((item, idx) => (
                    <div
                      key={item?._id || item?.productId || idx}
                      className="py-4 flex flex-col sm:flex-row justify-between gap-3"
                    >
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-neutral-100">
                          {item?.name || item?.title || `Item ${idx + 1}`}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">
                          Qty: {item?.quantity ?? 1}
                        </p>
                      </div>
                      <div className="text-sm font-bold text-gray-900 dark:text-neutral-100">
                        {formatMoney(item?.price ?? item?.amount ?? 0)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  No line items included in this order payload.
                </p>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#1E293B] rounded-xl p-6 border border-gray-200 dark:border-neutral-800 shadow-sm">
              <h3 className="text-base font-semibold mb-1 text-gray-900 dark:text-neutral-100">
                Customer Contact
              </h3>
              <p className="text-xs text-gray-500 dark:text-neutral-400 mb-4">
                {customerName}
              </p>

              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Mail className="text-[#1E293B] dark:text-slate-200" size={18} />
                  <span className="text-slate-700 dark:text-slate-300">
                    {customerEmail || "Not provided"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="text-[#1E293B] dark:text-slate-200" size={18} />
                  <span className="text-gray-700 dark:text-neutral-300">
                    {customerPhone || "Not provided"}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl p-6 border border-gray-200 dark:border-neutral-800 shadow-sm">
              <p className="text-xs font-mono text-gray-500 dark:text-neutral-400 mb-4">
                {orderdata?.transactionId || orderdata?.paymentId || orderRef}
              </p>
              <h4 className="font-semibold mb-3 text-gray-900 dark:text-neutral-100">
                Summary
              </h4>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-neutral-400">
                    Payment Method
                  </span>
                  <span className="font-medium">
                    {orderdata?.paymentMethod || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-neutral-400">
                    Subtotal
                  </span>
                  <span className="font-medium">
                    {formatMoney(orderdata?.subtotal ?? orderdata?.amount ?? 0)}
                  </span>
                </div>
                <div className="border-t border-slate-200 dark:border-slate-700 pt-3 mt-3 flex justify-between font-bold text-base">
                  <span className="text-[#1E293B] dark:text-white">Total</span>
                  <span className="text-[#1E293B] dark:text-white">
                    {formatMoney(orderdata?.totalAmount ?? orderdata?.total ?? 0)}
                  </span>
                </div>
              </div>
            </div>

            {address && (
              <div className="bg-white dark:bg-[#1E293B] rounded-xl p-6 border border-gray-200 dark:border-neutral-800 shadow-sm">
                <h3 className="text-base font-semibold mb-4 text-gray-900 dark:text-neutral-100">
                  Address
                </h3>
                <div className="flex gap-3">
                  <MapPin
                    className="text-[#1E293B] dark:text-slate-200 flex-shrink-0 mt-0.5"
                    size={20}
                  />
                  <div className="text-sm text-gray-600 dark:text-neutral-300">
                    {[
                      address.addressLine || address.street,
                      address.city,
                      address.state,
                      address.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ") || "On file"}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </ScrollArea>
  );
};

export default Page;
