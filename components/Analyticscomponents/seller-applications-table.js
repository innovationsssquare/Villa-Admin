"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllSellars } from "@/lib/Redux/Slices/sellarSlice";
import { useRouter } from "next/navigation";
import DocumentApprovalPage from "../Productsellercomponents/document-approval";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical, ExternalLink, FileCheck2 } from "lucide-react";

export default function SellerApplicationsTable() {
  const [activeTab, setActiveTab] = useState("seller");
  const [selectedApprovalApp, setSelectedApprovalApp] = useState(null);
  const dispatch = useDispatch();
  const { data, loading, error } = useSelector((state) => state.sellar);
  const router = useRouter();

  useEffect(() => {
    dispatch(fetchAllSellars("all"));
  }, [dispatch]);

  return (
    <div className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] p-3 mt-4 relative transition-colors">
      <div className="flex w-full items-center justify-between ">
        <Tabs
          defaultValue="seller"
          className="w-full"
          onValueChange={setActiveTab}
        >
          <TabsList className="grid w-[600px] grid-cols-2 mb-4 bg-transparent">
            <TabsTrigger
              value="seller"
              className={`text-sm border-0 rounded-none font-medium text-slate-900 dark:text-white ${
                activeTab === "seller" ? "border-b-2 border-[#1E293B] dark:border-slate-200" : ""
              }`}
            >
              Latest Seller Applications
            </TabsTrigger>
          </TabsList>

          <div className="absolute right-4 top-4 ">
            <Button
              onClick={() => router.push("/product-seller")}
              variant="default"
              className="bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 cursor-pointer text-white"
            >
              View all
            </Button>
          </div>

          <TabsContent value="seller" className="mt-2">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-gray-500 dark:text-neutral-400">
                <span className="loader2 " />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center py-10 text-red-500">
                {error}
              </div>
            ) : data?.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-neutral-400">
                No seller applications available
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-gray-100 dark:bg-neutral-900/60 border border-gray-200 dark:border-neutral-800">
                  <TableRow className="border-b border-gray-200 dark:border-neutral-800">
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      BUSINESS NAME
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      LOCATION
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      OWNER NAME
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      EMAIL ID
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      CONTACT
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium">
                      STATUS
                    </TableHead>
                    <TableHead className="text-[#9C9C9C] dark:text-neutral-400 text-sm font-medium text-right w-14">
                      ACTION
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.map((application, index) => (
                    <TableRow
                      key={index}
                      className="border-t border-gray-200 dark:border-neutral-800 h-14 hover:bg-gray-50 dark:hover:bg-neutral-800/40 transition-all"
                    >
                      <TableCell className="font-medium text-gray-900 dark:text-neutral-100">
                        {application?.BussinessName}
                      </TableCell>
                      <TableCell className="text-gray-700 dark:text-neutral-300">
                        {application?.CompanyId?.Address?.City}
                      </TableCell>
                      <TableCell className="text-gray-700 dark:text-neutral-300">{application?.Vendorname}</TableCell>
                      <TableCell className="text-gray-700 dark:text-neutral-300">{application.Email}</TableCell>
                      <TableCell className="text-gray-700 dark:text-neutral-300">{application?.Number}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`
                            ${
                              application.CompanyId === "Pending"
                                ? "text-amber-500 border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800/40"
                                : ""
                            }
                            ${
                              application?.isCompanyVerified === "Approved"
                                ? "text-green-500 border-green-200 bg-green-50 dark:bg-green-950/40 dark:border-green-800/40"
                                : ""
                            }
                          `}
                        >
                          {application?.isCompanyVerified}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${application?.BussinessName || "seller"}`}
                              title="Actions"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-48 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                          >
                            <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                              {application?.BussinessName || "Seller Actions"}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            {application.isCompanyVerified === "Approved" ? (
                              <DropdownMenuItem
                                onSelect={() =>
                                  router.push(
                                    `/product-seller/profile/${application?._id}`
                                  )
                                }
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>View Profile</span>
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onSelect={() => setSelectedApprovalApp(application)}
                                className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                              >
                                <FileCheck2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>View Details</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="provider" className="mt-4">
            <div className="text-center py-8 text-gray-500">
              No service provider applications available
            </div>
          </TabsContent>
        </Tabs>
      </div>
      <DocumentApprovalPage
        data={selectedApprovalApp}
        open={Boolean(selectedApprovalApp)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedApprovalApp(null);
        }}
        hideTrigger
      />
    </div>
  );
}
