import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, PenTool, Search, Trash2, Undo2 } from "lucide-react";
import {
  DEFAULT_ADMIN_COORDS,
  BOUNDARY_COLOR,
  parseCoordinates,
  isValidLatLng,
  renderDottedBoundaryOnGoogleMap,
} from "@/lib/coordinates";

function loadGoogleMapsScript(apiKey) {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("No window"));
    if (window.google?.maps) return resolve(window.google.maps);

    if (window.__villaAdminMapsPromise) {
      return window.__villaAdminMapsPromise.then(resolve).catch(reject);
    }

    const promise = new Promise((res, rej) => {
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
      if (existing) {
        const onLoad = () => (window.google?.maps ? res(window.google.maps) : rej(new Error("Maps missing")));
        const onErr = () => rej(new Error("Maps failed to load"));
        existing.addEventListener("load", onLoad, { once: true });
        existing.addEventListener("error", onErr, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.maps) res(window.google.maps);
        else rej(new Error("Google Maps unavailable"));
      };
      script.onerror = () => rej(new Error("Failed to load Google Maps."));
      document.head.appendChild(script);
    });

    window.__villaAdminMapsPromise = promise.catch((err) => {
      delete window.__villaAdminMapsPromise;
      throw err;
    });
    return window.__villaAdminMapsPromise.then(resolve).catch(reject);
  });
}

const MapPicker = ({
  coordinates,
  onCoordinatesChange,
  boundary = null,
  radiusKm = null,
  onBoundaryChange = null,
  onPlaceSelect = null,
}) => {
  const mapRef = useRef(null);
  const searchInputRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const boundaryOverlaysRef = useRef([]);
  const drawPolylineRef = useRef(null);
  const drawMarkersRef = useRef([]);
  const isMountedRef = useRef(true);

  const onCoordsRef = useRef(onCoordinatesChange);
  const onBoundaryRef = useRef(onBoundaryChange);
  const onPlaceRef = useRef(onPlaceSelect);
  const drawModeRef = useRef(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [mapType, setMapType] = useState("hybrid");
  const [drawMode, setDrawMode] = useState(false);
  const [draftPoints, setDraftPoints] = useState([]);

  const parsedInitial = parseCoordinates(coordinates) || {
    lat: DEFAULT_ADMIN_COORDS[0],
    lng: DEFAULT_ADMIN_COORDS[1],
  };
  const [latInput, setLatInput] = useState(String(parsedInitial.lat));
  const [lngInput, setLngInput] = useState(String(parsedInitial.lng));

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const effectiveError = !apiKey ? "Map preview is currently unavailable." : error;

  useEffect(() => {
    onCoordsRef.current = onCoordinatesChange;
  }, [onCoordinatesChange]);

  useEffect(() => {
    onBoundaryRef.current = onBoundaryChange;
  }, [onBoundaryChange]);

  useEffect(() => {
    onPlaceRef.current = onPlaceSelect;
  }, [onPlaceSelect]);

  useEffect(() => {
    drawModeRef.current = drawMode;
  }, [drawMode]);

  useEffect(() => {
    const parsed = parseCoordinates(coordinates);
    if (parsed) {
      setLatInput(String(parsed.lat));
      setLngInput(String(parsed.lng));
    }
  }, [coordinates]);

  const clearBoundaryOverlays = () => {
    boundaryOverlaysRef.current.forEach((ov) => {
      try {
        ov.setMap(null);
      } catch {}
    });
    boundaryOverlaysRef.current = [];
  };

  const clearDrawPreview = () => {
    if (drawPolylineRef.current) {
      try {
        drawPolylineRef.current.setMap(null);
      } catch {}
      drawPolylineRef.current = null;
    }
    drawMarkersRef.current.forEach((m) => {
      try {
        m.setMap(null);
      } catch {}
    });
    drawMarkersRef.current = [];
  };

  useEffect(() => {
    isMountedRef.current = true;
    if (!apiKey) return;

    let autocomplete = null;

    loadGoogleMapsScript(apiKey)
      .then((gmaps) => {
        if (!isMountedRef.current || !mapRef.current) return;

        const startPos = parseCoordinates(coordinates) || {
          lat: DEFAULT_ADMIN_COORDS[0],
          lng: DEFAULT_ADMIN_COORDS[1],
        };

        const map = new gmaps.Map(mapRef.current, {
          center: startPos,
          zoom: 12,
          mapTypeId: mapType,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
        });

        const marker = new gmaps.Marker({
          position: startPos,
          map,
          draggable: true,
          title: "Location center pin",
        });

        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (pos && typeof onCoordsRef.current === "function") {
            onCoordsRef.current([Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6))]);
          }
        });

        map.addListener("click", (e) => {
          if (!e.latLng) return;
          const clicked = {
            lat: Number(e.latLng.lat().toFixed(6)),
            lng: Number(e.latLng.lng().toFixed(6)),
          };
          if (drawModeRef.current) {
            setDraftPoints((prev) => [...prev, clicked]);
            return;
          }
          marker.setPosition(clicked);
          if (typeof onCoordsRef.current === "function") {
            onCoordsRef.current([clicked.lat, clicked.lng]);
          }
        });

        if (searchInputRef.current && gmaps.places?.Autocomplete) {
          autocomplete = new gmaps.places.Autocomplete(searchInputRef.current, {
            componentRestrictions: { country: "in" },
            fields: ["geometry", "name", "address_components", "formatted_address"],
          });
          autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            const loc = place?.geometry?.location;
            if (!loc) return;
            const next = {
              lat: Number(loc.lat().toFixed(6)),
              lng: Number(loc.lng().toFixed(6)),
            };
            marker.setPosition(next);
            map.setCenter(next);
            if (place.geometry.viewport) {
              map.fitBounds(place.geometry.viewport);
            } else {
              map.setZoom(13);
            }
            if (typeof onCoordsRef.current === "function") {
              onCoordsRef.current([next.lat, next.lng]);
            }
            if (typeof onPlaceRef.current === "function") {
              const comps = Array.isArray(place.address_components) ? place.address_components : [];
              const findComp = (type) =>
                comps.find((c) => c.types?.includes(type))?.long_name || "";
              onPlaceRef.current({
                name: place.name || "",
                city:
                  findComp("locality") ||
                  findComp("administrative_area_level_3") ||
                  findComp("administrative_area_level_2"),
                state: findComp("administrative_area_level_1"),
              });
            }
          });
        }

        mapInstanceRef.current = map;
        markerRef.current = marker;
        setIsLoading(false);
      })
      .catch(() => {
        if (!isMountedRef.current) return;
        setError("Failed to load Google Maps. Please try again later.");
        setIsLoading(false);
      });

    return () => {
      isMountedRef.current = false;
      clearBoundaryOverlays();
      clearDrawPreview();
      if (autocomplete && window.google?.maps?.event) {
        try {
          window.google.maps.event.clearInstanceListeners(autocomplete);
        } catch {}
      }
      if (markerRef.current) {
        try {
          markerRef.current.setMap(null);
        } catch {}
        markerRef.current = null;
      }
      if (mapInstanceRef.current && window.google?.maps?.event) {
        try {
          window.google.maps.event.clearInstanceListeners(mapInstanceRef.current);
        } catch {}
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  // Sync pin position
  useEffect(() => {
    const parsed = parseCoordinates(coordinates);
    if (mapInstanceRef.current && markerRef.current && parsed) {
      markerRef.current.setPosition(parsed);
      if (!boundary && !radiusKm) {
        mapInstanceRef.current.panTo(parsed);
      }
    }
  }, [coordinates, boundary, radiusKm]);

  // Sync map layer
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  // Render dotted boundary / radius preview
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || isLoading) return;
    clearBoundaryOverlays();

    const parsedCenter = parseCoordinates(coordinates);
    const { overlays, bounds } = renderDottedBoundaryOnGoogleMap(map, {
      boundary,
      center: parsedCenter,
      radiusKm,
      color: BOUNDARY_COLOR,
    });
    boundaryOverlaysRef.current = overlays;
    if (bounds && !drawMode) {
      map.fitBounds(bounds, 24);
    }
  }, [boundary, radiusKm, coordinates, isLoading, drawMode]);

  // Preview custom drawn polygon vertices
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gmaps = window?.google?.maps;
    if (!map || !gmaps) return;
    clearDrawPreview();
    if (draftPoints.length === 0) return;

    const previewPath =
      draftPoints.length >= 3 ? [...draftPoints, draftPoints[0]] : draftPoints;
    drawPolylineRef.current = new gmaps.Polyline({
      path: previewPath,
      strokeOpacity: 0,
      icons: [
        {
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 2.5,
            fillColor: "#FFFFFF",
            fillOpacity: 1,
            strokeColor: BOUNDARY_COLOR,
            strokeWeight: 1.5,
          },
          offset: "0",
          repeat: "9px",
        },
      ],
      map,
    });

    drawMarkersRef.current = draftPoints.map(
      (pt, i) =>
        new gmaps.Marker({
          position: pt,
          map,
          label: { text: String(i + 1), color: "#FFFFFF", fontSize: "10px" },
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: BOUNDARY_COLOR,
            fillOpacity: 1,
            strokeColor: "#FFFFFF",
            strokeWeight: 1.5,
          },
        })
    );
  }, [draftPoints]);

  const applyManualCoords = (nextLatStr, nextLngStr) => {
    const lat = Number(nextLatStr);
    const lng = Number(nextLngStr);
    if (
      nextLatStr !== "" &&
      nextLngStr !== "" &&
      isValidLatLng(lat, lng) &&
      typeof onCoordinatesChange === "function"
    ) {
      onCoordinatesChange([lat, lng]);
    }
  };

  const handleSaveDraftBoundary = () => {
    if (draftPoints.length < 3 || typeof onBoundaryChange !== "function") return;
    const ring = [...draftPoints, draftPoints[0]].map((p) => [p.lng, p.lat]);
    onBoundaryChange({ type: "Polygon", coordinates: [ring] }, "manual");
    setDrawMode(false);
    setDraftPoints([]);
  };

  if (effectiveError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{effectiveError}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {/* Places Search */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5 pointer-events-none" />
        <Input
          ref={searchInputRef}
          type="text"
          placeholder="Search place or village (e.g. Borgoan, Lonavala, Karjat)..."
          className="pl-8 h-9 text-xs"
        />
      </div>

      {/* Lat / Lng inputs (canonical [lat, lng]) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="latitude" className="text-xs">Latitude (-90 to 90)</Label>
          <Input
            id="latitude"
            type="number"
            step="any"
            value={latInput}
            onChange={(e) => {
              setLatInput(e.target.value);
              applyManualCoords(e.target.value, lngInput);
            }}
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="longitude" className="text-xs">Longitude (-180 to 180)</Label>
          <Input
            id="longitude"
            type="number"
            step="any"
            value={lngInput}
            onChange={(e) => {
              setLngInput(e.target.value);
              applyManualCoords(latInput, e.target.value);
            }}
            className="h-8 text-xs font-mono"
          />
        </div>
      </div>

      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex rounded-lg border border-border overflow-hidden">
          {[
            { id: "roadmap", label: "Map" },
            { id: "hybrid", label: "Satellite" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMapType(m.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                mapType === m.id
                  ? "bg-[#1E293B] text-white dark:bg-slate-200 dark:text-slate-900"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {typeof onBoundaryChange === "function" && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {!drawMode ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-[11px] gap-1 cursor-pointer"
                onClick={() => {
                  setDraftPoints([]);
                  setDrawMode(true);
                }}
              >
                <PenTool className="w-3 h-3 text-rose-500" />
                Draw Dotted Border
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px] gap-1 cursor-pointer"
                  onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                  disabled={draftPoints.length === 0}
                >
                  <Undo2 className="w-3 h-3" /> Undo
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 text-[11px] bg-rose-500 hover:bg-rose-600 text-white cursor-pointer"
                  onClick={handleSaveDraftBoundary}
                  disabled={draftPoints.length < 3}
                >
                  Apply ({draftPoints.length} pts)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 text-[11px] cursor-pointer"
                  onClick={() => {
                    setDrawMode(false);
                    setDraftPoints([]);
                  }}
                >
                  Cancel
                </Button>
              </>
            )}
            {boundary && !drawMode && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-[11px] text-rose-600 gap-1 cursor-pointer"
                onClick={() => onBoundaryChange(null, "none")}
              >
                <Trash2 className="w-3 h-3" /> Clear Border
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="relative w-full h-[320px] rounded-lg border border-border overflow-hidden bg-muted">
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/80">
            <div className="text-xs text-muted-foreground">Loading map...</div>
          </div>
        )}
        <div ref={mapRef} className="w-full h-full" />
      </div>

      <p className="text-[11px] text-muted-foreground">
        {drawMode
          ? "Click corners around the village/area to trace the pink dotted border (minimum 3 points), then click Apply."
          : "Click the map, search above, or drag the pin to set the center. Dotted borders render automatically on the website and mobile app."}
      </p>
    </div>
  );
};

export default MapPicker;
