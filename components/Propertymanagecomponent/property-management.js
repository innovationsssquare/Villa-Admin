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
import { SortableTableHead, TablePaginationBar, sortRows } from "@/components/ui/data-table-controls";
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
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  MapPin,
  Mail,
  Phone,
  Store,
  ChevronRight,
  Search,
  X,
  Sparkles,
  Flame,
  Check,
  Calendar,
  ExternalLink,
  MoreVertical,
} from "lucide-react";
import Image from "next/image";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllProperties } from "@/lib/Redux/Slices/sellarSlice";
import {
  GetAllCategoriesProperties,
  UpdatePropertyPromotion,
} from "@/lib/API/Seller/Sellar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { fetchAllCategories } from "@/lib/Redux/Slices/masterSlice";

const normalizeDetailSegment = (rawName = "") => {
  const lower = String(rawName || "").trim().toLowerCase();
  if (lower.startsWith("camp")) return "Camping";
  if (lower.startsWith("cott")) return "Cottage";
  if (lower.startsWith("hot")) return "Hotel";
  return "Villa";
};

const getPropertyDetailHref = (item, categories = [], selectedValue = "", hash = "") => {
  const catId = item?.category?._id || item?.category || selectedValue;
  const rawName =
    item?.category?.name ||
    categories?.find((c) => c?._id === catId)?.name ||
    "Villa";
  const segment = normalizeDetailSegment(rawName);
  return `/manage-property/View${segment}details/${item?._id}${hash}`;
};

const getPropertyLocationLabel = (item) =>
  item?.location?.area ||
  item?.address?.area ||
  item?.location?.name ||
  item?.address?.city ||
  item?.location?.city ||
  "—";

const getPropertyPhoneLabel = (item) =>
  item?.Number ||
  item?.owner?.phone ||
  item?.owner?.phoneNumber ||
  item?.phone ||
  "—";

export default function SellersManagement() {
  const [selectedValue, setSelectedValue] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [isapproved, setisapproved] = useState("");
  const [Tab, setTab] = useState("applications");
  const [catalogCache, setCatalogCache] = useState({});
  const [catalogError, setCatalogError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const router = useRouter();

  // Promotion Management State
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [selectedPropertyForPromotion, setSelectedPropertyForPromotion] = useState(null);
  const [promoForm, setPromoForm] = useState({
    isPromoted: false,
    promotionPriority: 100,
    customBadge: "Spotlight",
    promotedUntil: "",
  });
  const [promoSaving, setPromoSaving] = useState(false);

  const handleOpenPromote = (property) => {
    setSelectedPropertyForPromotion(property);
    const dateVal = property?.promotedUntil
      ? new Date(property.promotedUntil).toISOString().split("T")[0]
      : "";
    setPromoForm({
      isPromoted: Boolean(property?.isPromoted),
      promotionPriority: property?.promotionPriority != null ? property.promotionPriority : 100,
      customBadge: property?.customBadge || "Spotlight",
      promotedUntil: dateVal,
    });
    setPromoteModalOpen(true);
  };

  const handleSavePromotion = async () => {
    if (!selectedPropertyForPromotion) return;
    setPromoSaving(true);
    try {
      const categoryName =
        selectedPropertyForPromotion?.category?.name ||
        categories.find((c) => c._id === selectedValue)?.name ||
        "Villa";

      const res = await UpdatePropertyPromotion({
        category: categoryName,
        id: selectedPropertyForPromotion._id,
        data: {
          isPromoted: promoForm.isPromoted,
          promotionPriority: Number(promoForm.promotionPriority) || 0,
          customBadge: promoForm.customBadge,
          promotedUntil: promoForm.promotedUntil ? new Date(promoForm.promotedUntil).toISOString() : null,
        },
      });

      if (res?.success) {
        setPromoteModalOpen(false);
        setCatalogCache({});
        if (selectedValue && selectedValue !== "all") {
          dispatch(
            fetchAllProperties({
              id: selectedValue,
              isapproved,
              page: currentPage,
              limit: itemsPerPage,
            })
          );
        }
      } else {
        alert(res?.message || "Failed to update property promotion");
      }
    } catch (err) {
      console.error(err);
      alert("Error saving promotion: " + (err.message || err));
    } finally {
      setPromoSaving(false);
    }
  };
  const { data, loading, error, datapagination } = useSelector(
    (state) => state.sellar
  );
  const { analytics, loadinganalytics, analyticserror } = useSelector(
    (state) => state.sellar
  );
  const { categories } = useSelector((state) => state.master);

  const statusCacheKey = isapproved || "all-status";
  const hasSearchQuery = searchQuery.trim().length > 0;
  const isGlobalCatalogMode = selectedValue === "all" || hasSearchQuery;
  const cachedCatalog = catalogCache[statusCacheKey];
  const catalogLoading =
    isGlobalCatalogMode && categories?.length > 0 && cachedCatalog === undefined;

  const filteredProperties = useMemo(() => {
    const sourceList = isGlobalCatalogMode
      ? Array.isArray(cachedCatalog)
        ? cachedCatalog
        : []
      : Array.isArray(data)
      ? data
      : [];

    const categoryScoped =
      isGlobalCatalogMode && selectedValue && selectedValue !== "all"
        ? sourceList.filter((item) => {
            const catId = item?.category?._id || item?.category;
            return String(catId || "") === String(selectedValue);
          })
        : sourceList;

    if (!hasSearchQuery) return categoryScoped;

    const q = searchQuery.toLowerCase().trim();
    return categoryScoped.filter((item) => {
      const searchableFields = [
        item?.name,
        item?.title,
        item?.owner?.name,
        item?.owner?.email,
        item?.owner?.phone,
        item?.owner?.phoneNumber,
        item?.Number,
        item?.phone,
        item?.category?.name,
        item?.location?.area,
        item?.location?.city,
        item?.location?.name,
        item?.address?.area,
        item?.address?.city,
        item?.address?.state,
        item?._id,
      ];
      return searchableFields.some((val) =>
        String(val || "").toLowerCase().includes(q)
      );
    });
  }, [
    isGlobalCatalogMode,
    cachedCatalog,
    data,
    selectedValue,
    hasSearchQuery,
    searchQuery,
  ]);

  const sortedProperties = useMemo(() => {
    if (!isGlobalCatalogMode) return filteredProperties;
    return sortRows(filteredProperties, sortBy, sortOrder, {
      createdAt: (item) => item?.createdAt || "",
      updatedAt: (item) => item?.updatedAt || "",
      name: (item) => item?.name || item?.title || "",
      isapproved: (item) => item?.isapproved || "",
    });
  }, [isGlobalCatalogMode, filteredProperties, sortBy, sortOrder]);

  const effectiveTotalPages = isGlobalCatalogMode
    ? Math.max(1, Math.ceil(sortedProperties.length / itemsPerPage))
    : Number(datapagination?.totalPages || 1);
  const safeCurrentPage = isGlobalCatalogMode
    ? Math.min(currentPage, effectiveTotalPages)
    : currentPage;

  const visibleProperties = useMemo(() => {
    if (!isGlobalCatalogMode) return sortedProperties;
    const startIdx = (safeCurrentPage - 1) * itemsPerPage;
    return sortedProperties.slice(startIdx, startIdx + itemsPerPage);
  }, [isGlobalCatalogMode, sortedProperties, safeCurrentPage, itemsPerPage]);

  const effectiveLoading = isGlobalCatalogMode ? catalogLoading : loading;
  const effectiveError = isGlobalCatalogMode ? catalogError : error;

  const dispatch = useDispatch();
  useEffect(() => {
    if (selectedValue && selectedValue !== "all" && !hasSearchQuery) {
      dispatch(
          fetchAllProperties({
            id: selectedValue,
            isapproved,
            page: currentPage,
            limit: itemsPerPage,
            sortBy,
            sortOrder,
          })
        );
      }
    }, [dispatch, selectedValue, isapproved, itemsPerPage, currentPage, hasSearchQuery, sortBy, sortOrder]);

  useEffect(() => {
    if (!isGlobalCatalogMode || !categories?.length) return;
    if (catalogCache[statusCacheKey] !== undefined) return;

    let active = true;
    GetAllCategoriesProperties({ categories, isapproved })
      .then((res) => {
        if (!active) return;
        setCatalogError(null);
        setCatalogCache((prev) => ({
          ...prev,
          [statusCacheKey]: Array.isArray(res?.data) ? res.data : [],
        }));
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(err?.message || "Failed to load properties");
      });

    return () => {
      active = false;
    };
  }, [isGlobalCatalogMode, categories, isapproved, statusCacheKey, catalogCache]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get("status");
        const q = sp.get("search");
        if (s === "pending" || s === "rejected") {
          setTab("applications");
          setisapproved(s);
        } else if (s === "approved") {
          setTab("active");
          setisapproved("approved");
        }
        if (q) setSearchQuery(q);
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    dispatch(fetchAllCategories());
  }, [dispatch]);

  const handleSelectChange = (value) => {
    setSelectedValue(value);
    setCurrentPage(1);
  };

  const handletabchange = (value) => {
    setTab(value);
  };

  const handlePageChange = (newPage) => {
    const pagination = getCurrentPagination();
    if (
      pagination &&
      newPage >= 1 &&
      newPage <= pagination.totalPages &&
      newPage !== pagination.page
    ) {
      setCurrentPage(newPage);
    }
  };

  // Get current pagination data based on active mode
  const getCurrentPagination = () => {
    if (isGlobalCatalogMode) {
      return {
        page: safeCurrentPage,
        totalPages: effectiveTotalPages,
        total: filteredProperties.length,
        limit: itemsPerPage,
      };
    }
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

  const handleApprovalFilterChange = (nextApproved) => {
    setisapproved(nextApproved);
    setCurrentPage(1);
  };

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
          itemLabel="properties"
          onPageChange={(p) => handlePageChange(p)}
          onLimitChange={(l) => {
            setItemsPerPage(l);
            setCurrentPage(1);
          }}
        />
      </div>
    );
  };

  const renderFilterControls = () => (
    <div className="flex items-center gap-2.5 ml-4 shrink-0">
      <div className="relative w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
        <Input
          type="text"
          placeholder="Search name, location, owner, phone, ID..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
          className="pl-8 pr-8 h-9 text-xs bg-white dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 rounded-xl"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setCurrentPage(1);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <Select
        value={`${sortBy}:${sortOrder}`}
        onValueChange={(val) => {
          const [k, o] = val.split(":");
          setSortBy(k);
          setSortOrder(o);
          setCurrentPage(1);
        }}
      >
        <SelectTrigger className="h-9 w-40 border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white rounded-xl text-xs font-medium">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800">
          <SelectItem value="createdAt:desc" className="text-xs">Newest First</SelectItem>
          <SelectItem value="createdAt:asc" className="text-xs">Oldest First</SelectItem>
          <SelectItem value="name:asc" className="text-xs">Name (A–Z)</SelectItem>
          <SelectItem value="name:desc" className="text-xs">Name (Z–A)</SelectItem>
          <SelectItem value="isapproved:asc" className="text-xs">Status (A–Z)</SelectItem>
          <SelectItem value="updatedAt:desc" className="text-xs">Recently Updated</SelectItem>
        </SelectContent>
      </Select>
      <Select value={selectedValue} onValueChange={handleSelectChange}>
        <SelectTrigger className="h-9 w-44 border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white rounded-xl text-xs font-medium focus:ring-0 focus:ring-offset-0">
          <SelectValue placeholder="All Categories" />
        </SelectTrigger>
        <SelectContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-white">
          <SelectItem value="all" className="text-xs font-semibold">
            All Categories
          </SelectItem>
          {categories?.length > 0 ? (
            categories.map((cat) => (
              <SelectItem key={cat._id} value={cat._id} className="text-xs">
                {cat?.name}
              </SelectItem>
            ))
          ) : (
            <div className="p-1 text-center text-xs text-neutral-400">
              No Category available
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );

  const renderPropertyTable = () => (
    <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800">
      {effectiveLoading ? (
        <div className="flex items-center justify-center py-10 text-gray-500 dark:text-neutral-400">
          <span className="loader2 " />
        </div>
      ) : effectiveError ? (
        <div className="flex items-center justify-center py-10 text-red-500">
          {effectiveError}
        </div>
      ) : visibleProperties?.length === 0 ? (
        <div className="text-center py-10 text-gray-500 dark:text-neutral-400">
          {searchQuery ? (
            <div className="space-y-2">
              <p>No properties matching &quot;{searchQuery}&quot;</p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs text-[#1E293B] dark:text-slate-200 hover:underline font-medium cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            "No data available"
          )}
        </div>
      ) : (
        <Table>
          <TableHeader className="bg-gray-50 dark:bg-neutral-900 border-b border-gray-200 dark:border-neutral-800">
            <TableRow className="border-b border-gray-200 dark:border-neutral-800">
              <SortableTableHead
                label="Property Name"
                sortKey="name"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                defaultOrder="asc"
                className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
              />
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                Property Owner
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                Category
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                Location
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                Phone No
              </TableHead>
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
                Promotion
              </TableHead>
              <SortableTableHead
                label="Status"
                sortKey="isapproved"
                activeSortBy={sortBy}
                activeSortOrder={sortOrder}
                onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                defaultOrder="asc"
                className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider"
              />
              <TableHead className="text-xs font-semibold text-gray-500 dark:text-neutral-400 uppercase tracking-wider text-right w-16">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-neutral-800/60">
            {visibleProperties?.map((application, index) => {
              const detailHref = getPropertyDetailHref(
                application,
                categories,
                selectedValue
              );
              const calendarHref = getPropertyDetailHref(
                application,
                categories,
                selectedValue,
                "#availability-calendar"
              );

              return (
                <TableRow
                  key={application?._id || index}
                  className="border-b border-gray-200 dark:border-neutral-800/60 hover:bg-gray-50/60 dark:hover:bg-neutral-800/30 h-12 transition-colors"
                >
                  <TableCell className="font-semibold text-neutral-900 dark:text-white">
                    <div className="flex flex-col">
                      <span>{application?.name}</span>
                      {application?.isPromoted && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                          <Sparkles className="w-2.5 h-2.5" />
                          {application?.customBadge || "Promoted"} (P
                          {application?.promotionPriority || 0})
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-neutral-600 dark:text-neutral-300">
                    {application?.owner?.name || "—"}
                  </TableCell>
                  <TableCell className="text-neutral-600 dark:text-neutral-300">
                    {application?.category?.name || "—"}
                  </TableCell>
                  <TableCell className="text-neutral-600 dark:text-neutral-300">
                    {getPropertyLocationLabel(application)}
                  </TableCell>
                  <TableCell className="text-neutral-600 dark:text-neutral-300 tabular-nums">
                    {getPropertyPhoneLabel(application)}
                  </TableCell>
                  <TableCell>
                    {application?.isPromoted ? (
                      <div className="flex flex-col gap-0.5">
                        <Badge className="bg-[#1E293B] text-white dark:bg-[#334155] dark:text-white border-[#1E293B] dark:border-slate-600 text-[0.625rem] font-semibold px-2 py-0.5 gap-1 w-fit">
                          <Sparkles className="w-2.5 h-2.5 text-white" />
                          {application?.customBadge || "Spotlight"}
                        </Badge>
                        <span className="text-[10px] text-neutral-500 font-medium">
                          Priority {application?.promotionPriority || 0}
                          {application?.promotedUntil &&
                            ` · Ends ${new Date(
                              application.promotedUntil
                            ).toLocaleDateString("en-IN")}`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-neutral-400 font-normal">
                        Standard
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={`font-semibold text-xs px-2.5 py-0.5 rounded-full capitalize ${
                        application.isapproved === "pending"
                          ? "text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40"
                          : application.isapproved === "approved"
                          ? "text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40"
                          : application.isapproved === "rejected"
                          ? "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60"
                          : "text-neutral-500 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900"
                      }`}
                    >
                      {application?.isapproved}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for ${application?.name || "property"}`}
                          title="Actions"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-52 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                      >
                        <DropdownMenuLabel className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {application?.name || "Property Actions"}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                        <DropdownMenuItem
                          asChild
                          className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <Link href={calendarHref} className="flex items-center gap-2 text-xs">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Check Availability Calendar</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          asChild
                          className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <Link href={detailHref} className="flex items-center gap-2 text-xs">
                            <ExternalLink className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                            <span>View Property Details</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => handleOpenPromote(application)}
                          className="cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800 flex items-center gap-2 text-xs"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                          <span>
                            {application?.isPromoted ? "Edit Promotion" : "Promote Property"}
                          </span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );

  return (
    <div className="w-full rounded-xl border border-slate-200 dark:border-slate-700/80 h-full bg-white dark:bg-[#1E293B] p-3 shadow-2xs transition-colors">
      {/* Main Tabs */}
      <Tabs value={Tab} onValueChange={handletabchange} className="">
        <TabsList className="p-0 bg-transparent space-x-1.5 h-auto mb-3">
          <TabsTrigger
            value="applications"
            onClick={() => {
              setTab("applications");
              handleApprovalFilterChange("");
            }}
            className={`rounded-lg px-3.5 py-1.5 cursor-pointer text-xs font-semibold transition-colors ${
              Tab === "applications"
                ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                : "bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {`Owner's Properties`}
          </TabsTrigger>
          <TabsTrigger
            value="active"
            onClick={() => {
              setTab("active");
              handleApprovalFilterChange("approved");
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs cursor-pointer font-semibold transition-colors ${
              Tab === "active"
                ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                : "bg-slate-50 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Approved Properties
          </TabsTrigger>
        </TabsList>

        <TabsContent value="applications">
          {/* Profile Tabs and Filters */}
          <div className="flex justify-between items-center mb-4">
            <div className="border-b border-gray-200 dark:border-neutral-800 w-full">
              <div className="flex -mb-px">
                <button
                  onClick={() => handleApprovalFilterChange("")}
                  className={`mr-8 py-3 text-xs font-semibold cursor-pointer transition-colors ${
                    isapproved === ""
                      ? "border-b-2 border-[#1E293B] dark:border-slate-200 text-[#1E293B] dark:text-white"
                      : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200"
                  }`}
                >
                  All Properties
                </button>
                <button
                  onClick={() => handleApprovalFilterChange("pending")}
                  className={`mr-8 py-3 text-xs font-semibold cursor-pointer transition-colors ${
                    isapproved === "pending"
                      ? "border-b-2 border-[#1E293B] dark:border-slate-200 text-[#1E293B] dark:text-white"
                      : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200"
                  }`}
                >
                  Pending for Approval
                </button>
                <button
                  onClick={() => handleApprovalFilterChange("rejected")}
                  className={`mr-8 py-3 text-xs font-semibold cursor-pointer transition-colors ${
                    isapproved === "rejected"
                      ? "border-b-2 border-[#1E293B] dark:border-slate-200 text-[#1E293B] dark:text-white"
                      : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200"
                  }`}
                >
                  Rejected Properties
                </button>
              </div>
            </div>
            {renderFilterControls()}
          </div>

          {/* Table */}
          {renderPropertyTable()}
        </TabsContent>

        <TabsContent value="active">
          <div className="flex justify-between items-center mb-4">
            <div className="border-b border-gray-200 dark:border-neutral-800 w-full">
              <div className="flex -mb-px">
                <button
                  onClick={() => handleApprovalFilterChange("approved")}
                  className={`mr-8 py-3 text-xs font-semibold cursor-pointer transition-colors ${
                    isapproved === "approved"
                      ? "border-b-2 border-[#1E293B] dark:border-slate-200 text-[#1E293B] dark:text-white"
                      : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200"
                  }`}
                >
                  All Approved Properties
                </button>
              </div>
            </div>
            {renderFilterControls()}
          </div>

          {renderPropertyTable()}
        </TabsContent>

        {renderPaginationAlways()}
      </Tabs>

      {/* Promotion Management Modal Dialog */}
      <Dialog open={promoteModalOpen} onOpenChange={setPromoteModalOpen}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xl p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                <Sparkles className="w-4 h-4" />
              </div>
              <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
                Promote Property
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-neutral-500 dark:text-neutral-400">
              Boost &quot;{selectedPropertyForPromotion?.name}&quot; to top positions on the homepage, weekend escapes carousel, and search listings.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            {/* 1. Promotion Toggle */}
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40">
              <div>
                <label className="text-xs font-bold text-neutral-900 dark:text-white block">
                  Spotlight Promotion Active
                </label>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Pin stay at Tier 1 above organic listings
                </p>
              </div>
              <Switch
                checked={promoForm.isPromoted}
                onCheckedChange={(val) => setPromoForm((prev) => ({ ...prev, isPromoted: val }))}
              />
            </div>

            {promoForm.isPromoted && (
              <>
                {/* 2. Promotion Priority */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Priority Tier
                  </label>
                  <Select
                    value={String(promoForm.promotionPriority)}
                    onValueChange={(val) => setPromoForm((prev) => ({ ...prev, promotionPriority: Number(val) }))}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <SelectValue placeholder="Select Priority" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800">
                      <SelectItem value="100" className="text-xs font-semibold">
                        🔥 Top Spotlight (Priority 100 - Highest)
                      </SelectItem>
                      <SelectItem value="50" className="text-xs font-semibold">
                        ⭐ Featured Stay (Priority 50 - High)
                      </SelectItem>
                      <SelectItem value="25" className="text-xs font-semibold">
                        ⚡ Boosted Stay (Priority 25 - Moderate)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* 3. Badge Label */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Promo Badge Label
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {["Spotlight", "Featured", "Limited Deal", "Admin Pick", "Trending Now"].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setPromoForm((prev) => ({ ...prev, customBadge: tag }))}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all ${
                          promoForm.customBadge === tag
                            ? "bg-[#1E293B] text-white border-[#1E293B] dark:bg-[#334155] dark:text-white dark:border-slate-600"
                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <Input
                    type="text"
                    placeholder="Or enter custom badge text..."
                    value={promoForm.customBadge}
                    onChange={(e) => setPromoForm((prev) => ({ ...prev, customBadge: e.target.value }))}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                {/* 4. Expiration Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Active Duration / Expiry Date (Optional)
                  </label>
                  <div className="flex gap-1.5 mb-1.5">
                    {[
                      { label: "7 Days", days: 7 },
                      { label: "14 Days", days: 14 },
                      { label: "30 Days", days: 30 },
                    ].map(({ label, days }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          const d = new Date();
                          d.setDate(d.getDate() + days);
                          setPromoForm((prev) => ({
                            ...prev,
                            promotedUntil: d.toISOString().split("T")[0],
                          }));
                        }}
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 hover:text-[#1E293B] dark:hover:text-white transition-colors"
                      >
                        +{label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPromoForm((prev) => ({ ...prev, promotedUntil: "" }))}
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-500 hover:text-red-500 transition-colors"
                    >
                      No Expiry
                    </button>
                  </div>
                  <Input
                    type="date"
                    value={promoForm.promotedUntil}
                    onChange={(e) => setPromoForm((prev) => ({ ...prev, promotedUntil: e.target.value }))}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </>
            )}
          </div>

          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              variant="bordered"
              size="sm"
              onPress={() => setPromoteModalOpen(false)}
              className="text-xs font-semibold rounded-xl"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              isLoading={promoSaving}
              onPress={handleSavePromotion}
              className="text-xs font-bold rounded-lg bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white shadow-2xs"
            >
              Save Promotion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
