import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { X, Loader2, AlertCircle, UploadCloud, Sparkles, CheckCircle2 } from "lucide-react";
import MapPicker from "./MapPicker";
import { LookupLocationBoundary } from "@/lib/API/Location/Location";
import { DEFAULT_ADMIN_COORDS, parseCoordinates } from "@/lib/coordinates";

const MAX_FILE_SIZE_MB = 8;

const LocationForm = ({ location, onSubmit, onCancel }) => {
  const initialCoords = parseCoordinates(location?.coordinates);
  const [formData, setFormData] = useState({
    name: location?.name || "",
    type: location?.type || "city",
    city: location?.city || "",
    state: location?.state || "",
    coordinates: initialCoords ? [initialCoords.lat, initialCoords.lng] : DEFAULT_ADMIN_COORDS,
    radiusKm: location?.radiusKm ?? "",
    boundary: location?.boundary || null,
    boundarySource: location?.boundarySource || "none",
    description: location?.description || "",
    features: location?.features || [],
    isPopular: location?.isPopular || false,
    coverImage: location?.coverImage || "",
  });

  const [newFeature, setNewFeature] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(location?.coverImage || null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingBoundary, setIsFetchingBoundary] = useState(false);
  const [boundaryStatus, setBoundaryStatus] = useState(
    location?.boundary
      ? `Dotted border loaded (${location.boundarySource === "osm_nominatim" ? "OpenStreetMap" : "Custom"}).`
      : location?.radiusKm
        ? `Using ${location.radiusKm} km radius dotted circle.`
        : ""
  );
  const [formError, setFormError] = useState("");

  const handleImageChange = (e) => {
    setFormError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setFormError(`Image exceeds ${MAX_FILE_SIZE_MB}MB limit. Please choose a smaller image.`);
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    if (isUploading || isSubmitting) return;
    setSelectedFile(null);
    setImagePreview(null);
    setFormData((prev) => ({ ...prev, coverImage: "" }));
  };

  const handleFetchBoundary = async () => {
    const cleanName = formData.name.trim();
    if (!cleanName) {
      setFormError("Enter a Location Name first to fetch its dotted area border.");
      return;
    }
    setFormError("");
    setBoundaryStatus("");
    setIsFetchingBoundary(true);
    try {
      const res = await LookupLocationBoundary({
        name: cleanName,
        state: formData.state.trim() || undefined,
        coordinates: formData.coordinates,
      });
      if (res?.success && res?.found && res?.data?.boundary) {
        const nextCenter = parseCoordinates(res.data.center);
        setFormData((prev) => ({
          ...prev,
          boundary: res.data.boundary,
          boundarySource: "osm_nominatim",
          coordinates: nextCenter ? [nextCenter.lat, nextCenter.lng] : prev.coordinates,
        }));
        setBoundaryStatus(`Fetched dotted border for "${res.data.displayName || cleanName}".`);
      } else {
        setBoundaryStatus(
          res?.message ||
            "No official village/area polygon found. Set a radius (km) or click Draw Dotted Border on the map."
        );
      }
    } catch (err) {
      setBoundaryStatus(err?.message || "Could not look up area border right now.");
    } finally {
      setIsFetchingBoundary(false);
    }
  };

  const uploadImage = async (file) => {
    setIsUploading(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise((resolve, reject) => {
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: base64 }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to upload image");
      }
      return data.url;
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.name.trim()) {
      setFormError("Location name is required.");
      return;
    }

    const parsedCoords = parseCoordinates(formData.coordinates);
    if (!parsedCoords) {
      setFormError("Enter valid Latitude (-90 to 90) and Longitude (-180 to 180) coordinates.");
      return;
    }

    if (formData.radiusKm !== "" && formData.radiusKm !== null) {
      const r = Number(formData.radiusKm);
      if (!Number.isFinite(r) || r < 0.2 || r > 200) {
        setFormError("Fallback radius must be between 0.2 and 200 km.");
        return;
      }
    }

    if (!imagePreview && !formData.coverImage && !selectedFile) {
      setFormError("Cover image is required. Please upload an image for this location.");
      return;
    }

    setIsSubmitting(true);
    try {
      let uploadedImageUrl = formData.coverImage;
      if (selectedFile) {
        uploadedImageUrl = await uploadImage(selectedFile);
      }
      if (!uploadedImageUrl) {
        throw new Error("Cover image is required. Please upload an image.");
      }

      const payload = {
        name: formData.name.trim(),
        type: formData.type,
        city: formData.city.trim() || undefined,
        state: formData.state.trim() || undefined,
        coordinates: [parsedCoords.lat, parsedCoords.lng],
        radiusKm:
          formData.radiusKm === "" || formData.radiusKm === null
            ? null
            : Number(formData.radiusKm),
        boundary: formData.boundary || null,
        boundarySource: formData.boundary
          ? formData.boundarySource || "manual"
          : formData.radiusKm
            ? "radius"
            : "none",
        description: formData.description,
        features: formData.features,
        isPopular: formData.isPopular,
        coverImage: uploadedImageUrl,
      };

      const result = await onSubmit(payload);
      if (result && result.success === false) {
        setFormError(result.error || "Failed to save location");
      }
    } catch (err) {
      console.error("LocationForm submit error:", err);
      setFormError(err.message || "An error occurred while saving the location");
    } finally {
      setIsSubmitting(false);
    }
  };

  const addFeature = () => {
    const clean = newFeature.trim();
    if (clean) {
      setFormData((prev) =>
        prev.features.includes(clean)
          ? prev
          : { ...prev, features: [...prev.features, clean] }
      );
      setNewFeature("");
    }
  };

  const removeFeature = (feature) => {
    if (isSubmitting) return;
    setFormData((prev) => ({
      ...prev,
      features: prev.features.filter((f) => f !== feature),
    }));
  };

  const isLoading = isUploading || isSubmitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <Alert variant="destructive" className="py-2.5">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-sm font-medium">
            {formError}
          </AlertDescription>
        </Alert>
      )}

      {/* Location Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 w-full items-center gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-sm font-semibold">
            Location Name *
          </Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, name: value }));
              if (formError) setFormError("");
            }}
            placeholder="e.g. Borgoan, Lonavala, Pawna Lake"
            disabled={isLoading}
            required
          />
        </div>

        <div className="space-y-1.5 w-full">
          <Label htmlFor="type" className="text-sm font-semibold">
            Type *
          </Label>
          <Select
            value={formData.type}
            onValueChange={(value) => setFormData((prev) => ({ ...prev, type: value }))}
            disabled={isLoading}
          >
            <SelectTrigger id="type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="city">City</SelectItem>
              <SelectItem value="area">Area</SelectItem>
              <SelectItem value="landmark">Landmark</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="city" className="text-xs font-semibold">
            City / District (optional)
          </Label>
          <Input
            id="city"
            value={formData.city}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, city: value }));
            }}
            placeholder="e.g. Pen, Raigad"
            disabled={isLoading}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="state" className="text-xs font-semibold">
            State (optional)
          </Label>
          <Input
            id="state"
            value={formData.state}
            onChange={(e) => {
              const value = e.target.value;
              setFormData((prev) => ({ ...prev, state: value }));
            }}
            placeholder="e.g. Maharashtra"
            disabled={isLoading}
          />
        </div>
      </div>

      {/* Dotted Area Boundary Controls */}
      <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Map Dotted Border (Area Highlight)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Shows the pink dotted village/area outline on the website and guest app maps.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isLoading || isFetchingBoundary}
            onClick={handleFetchBoundary}
            className="h-8 text-xs gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:text-rose-300 cursor-pointer"
          >
            {isFetchingBoundary ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Fetch Dotted Border
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="radiusKm" className="text-xs whitespace-nowrap">
              Fallback Radius (km)
            </Label>
            <Input
              id="radiusKm"
              type="number"
              min="0.2"
              max="200"
              step="0.5"
              value={formData.radiusKm}
              onChange={(e) => {
                const value = e.target.value;
                setFormData((prev) => ({ ...prev, radiusKm: value }));
              }}
              placeholder="e.g. 5"
              disabled={isLoading}
              className="h-8 w-24 text-xs"
            />
          </div>
          {boundaryStatus && (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
              {formData.boundary && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
              <span>{boundaryStatus}</span>
            </p>
          )}
        </div>
      </div>

      {/* Map Picker with Coordinates & Dotted Border Preview */}
      <div className="space-y-2">
        <Label className="text-sm font-semibold">Coordinates &amp; Map Preview *</Label>
        <MapPicker
          coordinates={formData.coordinates}
          boundary={formData.boundary}
          radiusKm={formData.radiusKm ? Number(formData.radiusKm) : null}
          onCoordinatesChange={(coords) =>
            setFormData((prev) => ({ ...prev, coordinates: coords }))
          }
          onBoundaryChange={(nextBoundary, source) => {
            setFormData((prev) => ({
              ...prev,
              boundary: nextBoundary,
              boundarySource: source || (nextBoundary ? "manual" : "none"),
            }));
            setBoundaryStatus(
              nextBoundary ? "Custom dotted border applied." : "Dotted border cleared."
            );
          }}
          onPlaceSelect={({ name, city, state }) => {
            setFormData((prev) => ({
              ...prev,
              name: prev.name || name,
              city: prev.city || city,
              state: prev.state || state,
            }));
          }}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description" className="text-sm font-semibold">
          Description
        </Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => {
            const value = e.target.value;
            setFormData((prev) => ({ ...prev, description: value }));
          }}
          placeholder="Brief description of the destination or area"
          rows={3}
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-semibold">Features &amp; Highlights</Label>
        <div className="flex gap-2">
          <Input
            value={newFeature}
            onChange={(e) => setNewFeature(e.target.value)}
            placeholder="e.g. Waterfalls, Mountain View, Lake Touch"
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addFeature();
              }
            }}
          />
          <Button
            type="button"
            onClick={addFeature}
            variant="secondary"
            disabled={isLoading || !newFeature.trim()}
          >
            Add
          </Button>
        </div>
        {formData.features.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {formData.features.map((feature) => (
              <Badge key={feature} variant="secondary" className="pl-2.5 pr-1 py-1">
                {feature}
                <button
                  type="button"
                  className="ml-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  onClick={() => removeFeature(feature)}
                  disabled={isLoading}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between p-3.5 border border-border rounded-lg bg-card">
        <div className="space-y-0.5">
          <Label htmlFor="isPopular" className="text-sm font-semibold cursor-pointer">
            Popular Destination
          </Label>
          <p className="text-xs text-muted-foreground">
            Display this location in featured search filters &amp; home carousels
          </p>
        </div>
        <Switch
          id="isPopular"
          checked={formData.isPopular}
          disabled={isLoading}
          onCheckedChange={(checked) =>
            setFormData((prev) => ({ ...prev, isPopular: checked }))
          }
        />
      </div>

      {/* Cover Image Upload */}
      <div className="space-y-2">
        <Label className="text-sm font-semibold flex items-center gap-1">
          Cover Image <span className="text-red-500">*</span>
        </Label>

        <div className="border-2 border-dashed border-gray-200 dark:border-neutral-800 rounded-lg p-4 flex flex-col items-center justify-center bg-gray-50/50 dark:bg-neutral-900/30">
          {imagePreview ? (
            <div className="relative h-44 w-full max-w-sm rounded-lg overflow-hidden border border-gray-200 dark:border-neutral-700 shadow-xs">
              <img
                src={imagePreview}
                alt="Location Cover Preview"
                className="h-full w-full object-cover"
              />
              {isUploading && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1E293B] dark:text-slate-200" />
                  <span className="text-xs font-medium">Uploading image...</span>
                </div>
              )}
              {!isLoading && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="absolute top-2 right-2 h-7 w-7 rounded-full p-0 shadow-md cursor-pointer"
                  onClick={removeImage}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ) : (
            <label
              className={`flex flex-col items-center justify-center w-full py-6 cursor-pointer ${
                isLoading ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 flex items-center justify-center mb-2">
                <UploadCloud className="w-6 h-6" />
              </div>
              <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                Click to upload cover photo
              </span>
              <span className="text-xs text-muted-foreground mt-1">
                PNG, JPG, or WEBP up to {MAX_FILE_SIZE_MB}MB
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isLoading}
                onChange={handleImageChange}
              />
            </label>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3 pt-3 border-t border-border">
        <Button
          type="submit"
          disabled={isLoading}
          className="flex-1 bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white cursor-pointer h-10 font-semibold"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {isUploading ? "Uploading image..." : "Saving location..."}
            </>
          ) : location ? (
            "Update Location"
          ) : (
            "Create Location"
          )}
        </Button>
        <Button
          type="button"
          disabled={isLoading}
          variant="outline"
          onClick={onCancel}
          className="h-10 cursor-pointer"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
};

export default LocationForm;
