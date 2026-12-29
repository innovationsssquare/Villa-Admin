"use client";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { parseCoordinates } from "@/lib/coordinates";
import {
  fetchLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  clearLocationError,
} from "@/lib/Redux/Slices/locationSlice";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortableTableHead, TablePaginationBar, sortRows } from "@/components/ui/data-table-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import {
  Pencil,
  Trash2,
  Plus,
  Search,
  MapPin,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  RefreshCw,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import LocationForm from "./LocationForm";
import { toast } from "sonner";

const LocationTable = () => {
  const dispatch = useDispatch();
  const { locations, loading, error: reduxError } = useSelector(
    (state) => state.location
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load locations on mount
  useEffect(() => {
    dispatch(fetchLocations());
  }, [dispatch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy, sortOrder]);

  // Search filter + sort (latest first by default)
  const safeLocations = Array.isArray(locations) ? locations : [];
  const filteredLocations = safeLocations.filter(
    (location) =>
      location?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      location?.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      location?.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedLocations = sortRows(filteredLocations, sortBy, sortOrder, {
    name: (l) => l?.name || "",
    type: (l) => l?.type || "",
    isPopular: (l) => Boolean(l?.isPopular),
    createdAt: (l) => l?.createdAt || "",
  });

  const totalPages = Math.max(1, Math.ceil(sortedLocations.length / itemsPerPage));
  const paginatedLocations = sortedLocations.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Handle Create
  const handleCreate = async (data) => {
    try {
      const res = await dispatch(createLocation(data));
      if (res.meta.requestStatus === "fulfilled" && res.payload?.success !== false) {
        toast.success("Location created successfully");
        setIsFormOpen(false);
        setEditingLocation(null);
        return { success: true };
      } else {
        const errorMsg =
          res.payload?.message ||
          (typeof res.payload === "string" ? res.payload : null) ||
          res.error?.message ||
          "Failed to create location";
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err) {
      toast.error(err.message || "Failed to create location");
      return { success: false, error: err.message };
    }
  };

  // Handle Update
  const handleUpdate = async (data) => {
    if (!editingLocation) return;
    try {
      const res = await dispatch(
        updateLocation({ id: editingLocation._id, data })
      );
      if (res.meta.requestStatus === "fulfilled" && res.payload?.success !== false) {
        toast.success("Location updated successfully");
        setIsFormOpen(false);
        setEditingLocation(null);
        return { success: true };
      } else {
        const errorMsg =
          res.payload?.message ||
          (typeof res.payload === "string" ? res.payload : null) ||
          res.error?.message ||
          "Failed to update location";
        toast.error(errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (err) {
      toast.error(err.message || "Failed to update location");
      return { success: false, error: err.message };
    }
  };

  // Handle Delete
  const handleDelete = async (id) => {
    setIsDeleting(true);
    try {
      const res = await dispatch(deleteLocation(id));
      if (res.meta.requestStatus === "fulfilled" && res.payload?.res?.success !== false) {
        toast.success("Location deleted successfully");
      } else {
        const errorMsg =
          res.payload?.message ||
          (typeof res.payload === "string" ? res.payload : null) ||
          "Failed to delete location";
        toast.error(errorMsg);
      }
    } catch (err) {
      toast.error(err.message || "Failed to delete location");
    } finally {
      setIsDeleting(false);
      setDeletingId(null);
    }
  };

  const openEditDialog = (location) => {
    setEditingLocation(location);
    setIsFormOpen(true);
  };

  const closeFormDialog = () => {
    setIsFormOpen(false);
    setEditingLocation(null);
  };

  const getTypeBadgeVariant = (type) => {
    switch (type) {
      case "city":
        return "default";
      case "area":
        return "secondary";
      case "landmark":
        return "outline";
      default:
        return "default";
    }
  };

  return (
    <div className="space-y-4">
      {/* Redux Error Banner */}
      {reduxError && (
        <Alert variant="destructive" className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <AlertDescription className="text-sm font-medium">
              {reduxError}
            </AlertDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dispatch(clearLocationError())}
            className="h-7 px-2 text-xs"
          >
            Dismiss
          </Button>
        </Alert>
      )}

      {/* Top bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 pr-9"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => dispatch(fetchLocations())}
            disabled={loading}
            className="h-10 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={() => {
              setEditingLocation(null);
              setIsFormOpen(true);
            }}
            className="w-full sm:w-auto bg-[#1E293B] text-white hover:bg-[#0F172A] dark:bg-[#334155] dark:text-white dark:hover:bg-slate-600 cursor-pointer h-10 font-semibold"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Location
          </Button>
        </div>
      </div>

      {/* Table */}
      <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] overflow-hidden p-0 transition-colors">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50 dark:bg-neutral-900/60 border-b border-gray-200 dark:border-neutral-800">
                <SortableTableHead
                  label="Name"
                  sortKey="name"
                  activeSortBy={sortBy}
                  activeSortOrder={sortOrder}
                  onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                  defaultOrder="asc"
                  className="font-semibold text-gray-700 dark:text-neutral-300"
                />
                <SortableTableHead
                  label="Type"
                  sortKey="type"
                  activeSortBy={sortBy}
                  activeSortOrder={sortOrder}
                  onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                  defaultOrder="asc"
                  className="font-semibold text-gray-700 dark:text-neutral-300"
                />
                <TableHead className="font-semibold text-gray-700 dark:text-neutral-300 hidden md:table-cell">
                  Coordinates (Lat, Lng) &amp; Border
                </TableHead>
                <SortableTableHead
                  label="Features"
                  sortKey="isPopular"
                  activeSortBy={sortBy}
                  activeSortOrder={sortOrder}
                  onSort={(k, o) => { setSortBy(k); setSortOrder(o); setCurrentPage(1); }}
                  className="font-semibold text-gray-700 dark:text-neutral-300 hidden lg:table-cell"
                />
                <TableHead className="font-semibold text-gray-700 dark:text-neutral-300 text-right w-14">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200" />
                      <span className="text-sm text-muted-foreground">Loading locations...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredLocations.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-10 text-muted-foreground dark:text-neutral-400"
                  >
                    {searchQuery ? `No locations matching "${searchQuery}"` : "No locations found"}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedLocations.map((location) => {
                  const parsedCoords = parseCoordinates(location?.coordinates);
                  const coordsText = parsedCoords
                    ? `${parsedCoords.lat.toFixed(4)}, ${parsedCoords.lng.toFixed(4)}`
                    : "—";
                  const borderBadge = location?.boundary
                    ? location.boundarySource === "osm_nominatim"
                      ? { label: "Dotted Border (OSM)", cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800" }
                      : { label: "Custom Border", cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800" }
                    : location?.radiusKm
                      ? { label: `${location.radiusKm} km radius`, cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800" }
                      : { label: "No Border", cls: "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700" };

                  return (
                    <TableRow
                      key={location?._id}
                      className="hover:bg-gray-50/60 dark:hover:bg-neutral-800/40 border-b border-gray-100 dark:border-neutral-800 transition-colors"
                    >
                      <TableCell className="font-medium text-gray-900 dark:text-white">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-[#1E293B] dark:text-slate-200 shrink-0" />
                          <span className="font-semibold">{location?.name}</span>
                          {location?.isPopular && (
                            <Badge variant="secondary" className="text-[10px] bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-100 border-slate-200 dark:border-slate-700">
                              Popular
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={getTypeBadgeVariant(location?.type)}
                          className="bg-green-100 dark:bg-green-950/40 border text-green-700 dark:text-green-400 border-green-300 dark:border-green-800/60 capitalize"
                        >
                          {location?.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-xs text-gray-600 dark:text-neutral-400">
                        <div className="space-y-1">
                          <div>{coordsText}</div>
                          <Badge variant="outline" className={`text-[10px] font-sans font-medium ${borderBadge.cls}`}>
                            {borderBadge.label}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {location.features?.slice(0, 2).map((feature) => (
                            <Badge
                              key={feature}
                              variant="outline"
                              className="text-xs"
                            >
                              {feature}
                            </Badge>
                          ))}
                          {location.features?.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{location.features.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${location?.name || "location"}`}
                              title="Actions"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A]/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 transition-colors cursor-pointer"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-44 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-lg"
                          >
                            <DropdownMenuLabel className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 truncate">
                              {location?.name || "Location Actions"}
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            <DropdownMenuItem
                              onSelect={() => openEditDialog(location)}
                              className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>Edit Location</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-200 dark:bg-slate-700" />
                            <DropdownMenuItem
                              onSelect={() => setDeletingId(location._id)}
                              className="cursor-pointer text-xs font-medium text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:focus:text-rose-400 focus:bg-rose-50 dark:focus:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete Location</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Bar */}
        {sortedLocations.length > 0 && (
          <div className="p-2.5 border-t border-gray-200 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-900/30">
            <TablePaginationBar
              page={currentPage}
              limit={itemsPerPage}
              total={sortedLocations.length}
              totalPages={totalPages}
              itemLabel="locations"
              onPageChange={(p) => setCurrentPage(p)}
              onLimitChange={(l) => { setItemsPerPage(l); setCurrentPage(1); }}
            />
          </div>
        )}
      </Card>

      {/* Form Dialog */}
      <Dialog open={isFormOpen} onOpenChange={closeFormDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingLocation ? "Edit Location" : "Add New Location"}
            </DialogTitle>
            <DialogDescription>
              {editingLocation
                ? "Update the location coordinates, highlights, and cover image"
                : "Fill in the details to create a new destination or area"}
            </DialogDescription>
          </DialogHeader>
          <LocationForm
            location={editingLocation}
            onSubmit={editingLocation ? handleUpdate : handleCreate}
            onCancel={closeFormDialog}
          />
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog
        open={deletingId !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Location?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              location and its cover image from the platform.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (deletingId) handleDelete(deletingId);
              }}
              disabled={isDeleting}
              className="bg-red-500 cursor-pointer hover:bg-red-600 text-white"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default LocationTable;
