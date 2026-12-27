"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Filter } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortableTableHead, TablePaginationBar } from "@/components/ui/data-table-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@heroui/react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import DocumentApprovalPage from "./document-approval";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { MapPin, Mail, Phone, Store, ChevronRight, PhoneCall, Search, X, MoreVertical, ExternalLink } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import dashiconsstore from "@/public/Asset/dashiconsstore.png";
import Image from "next/image";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllPropertiesowner } from "@/lib/Redux/Slices/ownerSlice";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis
} from "@/components/ui/pagination";
import { useRouter } from "next/navigation";
import Profilecard from "./Profilecard";
import { Badge } from "@/components/ui/badge";
import { fetchAllCategories } from "@/lib/Redux/Slices/masterSlice";

export default function SellersManagement() {
  const [selectedValue, setSelectedValue] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [isVerified, setisVerified] = useState();
  const [Tab, setTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const router = useRouter();
  const { data, loading, error, datapagination } = useSelector(
    (state) => state.owner
  );
  const { categories } = useSelector((state) => state.master);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const filteredOwners = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(
      fetchAllPropertiesowner({
        isVerified,
        page: currentPage,
        limit: itemsPerPage,
        search: debouncedSearch,
        sortBy,
        sortOrder,
      })
    );
  }, [dispatch, isVerified, itemsPerPage, currentPage, debouncedSearch, sortBy, sortOrder]);

  useEffect(() => {
    dispatch(fetchAllCategories());
  }, [dispatch]);

  const handletabchange = (value) => {
    setTab(value);
    setCurrentPage(1);
    if (value === "verified") setisVerified(true);
    else if (value === "pending") setisVerified(false);
    else setisVerified(undefined);
  };

  const handlePageChange = (newPage) => {
    const pagination = getCurrentPagination();
    if (
      pagination &&
      newPage >= 1 &&
      newPage <= pagination.totalPages &&
      newPage !== currentPage
    ) {
      setCurrentPage(newPage);
    }
  };

  // Get current pagination data based on active tab
  const getCurrentPagination = () => {
    return datapagination;
  };

  // Generate page numbers to display
  const getVisiblePages = () => {
    const pagination = getCurrentPagination();
    if (!pagination) return [];

    const { page: currentPageFromAPI, totalPages } = pagination;
    const delta = 2; // Number of pages to show on each side of current page
    const range = [];
    const rangeWithDots = [];

    // Always show first page
    range.push(1);

    // Add pages around current page
    for (
      let i = Math.max(2, currentPageFromAPI - delta);
      i <= Math.min(totalPages - 1, currentPageFromAPI + delta);
      i++
    ) {
      range.push(i);
    }

    // Always show last page if there are multiple pages
    if (totalPages > 1) {
      range.push(totalPages);
    }

    // Remove duplicates and sort
    const uniqueRange = [...new Set(range)].sort((a, b) => a - b);

    // Add ellipsis where needed
    let prev = 0;
    for (const page of uniqueRange) {
      if (page - prev > 1) {
        rangeWithDots.push("ellipsis");
      }
      rangeWithDots.push(page);
      prev = page;
    }

    return rangeWithDots;
  };

  // Reset to page 1 when switching tabs
  useEffect(() => {
    setCurrentPage(1);
  }, [isVerified]);

  const renderPaginationAlways = () => {
    const pagination = getCurrentPagination();

    if (!pagination) {
      return null;
    }

    const { page: currentPageFromAPI, totalPages, total } = pagination;
    const visiblePages = getVisiblePages();

    return (
      <div className="mt-4">
        <TablePaginationBar
          page={currentPageFromAPI || currentPage}
          limit={itemsPerPage}
          total={total || 0}
          totalPages={totalPages || 1}
          itemLabel="owners"
          onPageChange={(p) => handlePageChange(p)}
          onLimitChange={(l) => {
            setItemsPerPage(l);
            setCurrentPage(1);
          }}
        />
      </div>
    );
  };

  return (
    <div className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 h-full bg-white dark:bg-[#1E293B] p-3 shadow-2xs transition-colors">
      {/* Main Tabs */}
      <Tabs value={Tab} onValueChange={handletabchange} className="">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <TabsList className="p-0 bg-transparent space-x-1.5 h-auto">
            <TabsTrigger
              value="all"
              onClick={() => {
                setTab("all");
                setisVerified(undefined);
              }}
              className={`rounded-lg px-3.5 py-1.5 cursor-pointer text-xs font-semibold transition-colors ${
                Tab === "all"
                  ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                  : "bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
             All Owners
            </TabsTrigger>
            <TabsTrigger
              value="verified"
              onClick={() => {
                setTab("verified");
                setisVerified(true);
                setCurrentPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs cursor-pointer font-semibold transition-colors ${
                Tab === "verified"
                  ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                  : "bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              Verified Owners
            </TabsTrigger>
            <TabsTrigger
              value="pending"
              onClick={() => {
                setTab("pending");
                setisVerified(false);
                setCurrentPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs cursor-pointer font-semibold transition-colors ${
                Tab === "pending"
                  ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                  : "bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              Pending Verification
            </TabsTrigger>
            <Link
              href="/host-inquiries"
              className="rounded-lg px-3 py-1.5 cursor-pointer text-xs font-semibold transition-colors bg-slate-100 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Host Inquiries (Leads)</span>
            </Link>
          </TabsList>

          <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(val) => {
              const [k, o] = val.split(":");
              setSortBy(k);
              setSortOrder(o);
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-44 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 rounded-lg">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc" className="text-xs">Newest First</SelectItem>
              <SelectItem value="createdAt:asc" className="text-xs">Oldest First</SelectItem>
              <SelectItem value="name:asc" className="text-xs">Name (A–Z)</SelectItem>
              <SelectItem value="name:desc" className="text-xs">Name (Z–A)</SelectItem>
              <SelectItem value="isVerified:desc" className="text-xs">Verified First</SelectItem>
              <SelectItem value="updatedAt:desc" className="text-xs">Recently Updated</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search owners..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-8 pr-8 h-8 text-xs bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700 rounded-lg"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          </div>
        </div>

        <TabsContent value="all">
          {/* Table */}
          <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-gray-500 dark:text-neutral-400">
                <span className="loader2 " />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center py-10 text-red-500">
                {error}
              </div>
            ) : filteredOwners?.length === 0 ? (
              <div className="text-center py-10 text-gray-500 dark:text-neutral-400">
                {searchQuery ? (
                  <div className="space-y-2">
                    <p>No owners matching &quot;{searchQuery}&quot;</p>
                    <button
                      onClick={() => setSearchQuery("")}
                      className="text-xs text-[#1E293B] dark:text-slate-200 hover:underline font-medium cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  "No Owners available"
                )}
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-gray-50 dark:bg-neutral-900 border-b border-gray-200 dark:border-neutral-800">
                  <TableRow className="border-b border-gray-200 dark:border-neutral-800">
                    <SortableTableHead
                      label="Owner Name"
                      sortKey="name"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      defaultOrder="asc"
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <SortableTableHead
                      label="Email"
                      sortKey="email"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      defaultOrder="asc"
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                      Phone No
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                      Total Properties
                    </TableHead>
                    <SortableTableHead
                      label="Status"
                      sortKey="isVerified"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider text-right w-14">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 dark:divide-neutral-800/60">
                  {filteredOwners?.map((application, index) => (
                    <TableRow
                      key={index}
                      className="border-b border-gray-200 dark:border-neutral-800/60 hover:bg-gray-50/60 dark:hover:bg-neutral-800/30 h-12 transition-colors"
                    >
                      <TableCell className="font-semibold text-neutral-900 dark:text-white">
                        {application?.name}
                      </TableCell>
                      <TableCell className="text-neutral-600 dark:text-neutral-300">{application?.email}</TableCell>
                      <TableCell className="text-neutral-600 dark:text-neutral-300">{application?.phone || application?.bankDetails?.phone || "N/A"}</TableCell>
                      <TableCell className="font-medium text-neutral-800 dark:text-neutral-200">{application?.properties?.length || 0}</TableCell>
                      <TableCell>
                        <Badge
                          className={`font-semibold text-xs px-2.5 py-0.5 rounded-full ${
                            application.isVerified === false
                              ? "text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40"
                              : application.isVerified === true
                              ? "text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40"
                              : "text-neutral-500 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900"
                          }`}
                        >
                          {application.isVerified ? "Verified" : "Not Verified"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${application?.name || "owner"}`}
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
                              {application?.name || "Owner Actions"}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            <DropdownMenuItem
                              onSelect={() =>
                                router.push(
                                  `/property-owner/Viewdetails/${application?._id}`
                                )
                              }
                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>View Profile</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="verified">
           <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-gray-500 dark:text-neutral-400">
                <span className="loader2 " />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center py-10 text-red-500">
                {error}
              </div>
            ) : filteredOwners?.length === 0 ? (
              <div className="text-center py-10 text-gray-500 dark:text-neutral-400">
                {searchQuery ? (
                  <div className="space-y-2">
                    <p>No owners matching &quot;{searchQuery}&quot;</p>
                    <button
                      onClick={() => setSearchQuery("")}
                      className="text-xs text-[#1E293B] dark:text-slate-200 hover:underline font-medium cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  "No Owners available"
                )}
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-gray-50 dark:bg-neutral-900 border-b border-gray-200 dark:border-neutral-800">
                  <TableRow className="border-b border-gray-200 dark:border-neutral-800">
                    <SortableTableHead
                      label="Owner Name"
                      sortKey="name"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      defaultOrder="asc"
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <SortableTableHead
                      label="Email"
                      sortKey="email"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      defaultOrder="asc"
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                      Phone No
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                      Total Properties
                    </TableHead>
                    <SortableTableHead
                      label="Status"
                      sortKey="isVerified"
                      activeSortBy={sortBy}
                      activeSortOrder={sortOrder}
                      onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                      className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
                    />
                    <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider text-right w-14">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 dark:divide-neutral-800/60">
                  {filteredOwners?.map((application, index) => (
                    <TableRow
                      key={index}
                      className="border-b border-gray-200 dark:border-neutral-800/60 hover:bg-gray-50/60 dark:hover:bg-neutral-800/30 h-12 transition-colors"
                    >
                      <TableCell className="font-semibold text-neutral-900 dark:text-white">
                        {application?.name}
                      </TableCell>
                      <TableCell className="text-neutral-600 dark:text-neutral-300">{application?.email}</TableCell>
                      <TableCell className="text-neutral-600 dark:text-neutral-300">{application?.phone || application?.bankDetails?.phone || "N/A"}</TableCell>
                      <TableCell className="font-medium text-neutral-800 dark:text-neutral-200">{application?.properties?.length || 0}</TableCell>
                      <TableCell>
                        <Badge
                          className={`font-semibold text-xs px-2.5 py-0.5 rounded-full ${
                            application.isVerified === false
                              ? "text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40"
                              : application.isVerified === true
                              ? "text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40"
                              : "text-neutral-500 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900"
                          }`}
                        >
                          {application.isVerified ? "Verified" : "Not Verified"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${application?.name || "owner"}`}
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
                              {application?.name || "Owner Actions"}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            <DropdownMenuItem
                              onSelect={() =>
                                router.push(
                                  `/property-owner/Viewdetails/${application?._id}`
                                )
                              }
                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>View Profile</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        {renderPaginationAlways()}
      </Tabs>
    </div>
  );
}
