"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, ExternalLink } from "lucide-react";
import {
  parseCoordinates,
  buildGoogleMapsUrl,
  renderDottedBoundaryOnGoogleMap,
} from "@/lib/coordinates";

export default function PropertyMapPreview({
  coordinates,
  location,
  propertyName = "Property",
  addressLabel = "",
}) {
  const mapRef = useRef(null);
  const [error, setError] = useState("");
  const parsed = parseCoordinates(coordinates || location?.coordinates);
  const mapsUrl = buildGoogleMapsUrl(
    coordinates || location?.coordinates,
    addressLabel || propertyName
  );
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  useEffect(() => {
    if (!parsed || !apiKey || !mapRef.current) return;
    let active = true;
    let map = null;
    let marker = null;
    let overlays = [];

    const init = () => {
      if (!active || !mapRef.current || !window.google?.maps) return;
      map = new window.google.maps.Map(mapRef.current, {
        center: parsed,
        zoom: 14,
        mapTypeId: "hybrid",
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });
      marker = new window.google.maps.Marker({
        position: parsed,
        map,
        title: propertyName,
      });
      if (location?.boundary || location?.radiusKm) {
        const res = renderDottedBoundaryOnGoogleMap(map, {
          boundary: location.boundary,
          center: parseCoordinates(location.coordinates) || parsed,
          radiusKm: location.radiusKm,
        });
        overlays = res.overlays;
      }
    };

    if (window.google?.maps) {
      init();
    } else {
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
      if (existing) {
        existing.addEventListener("load", init, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
        script.async = true;
        script.defer = true;
        script.onload = init;
        script.onerror = () => active && setError("Map preview unavailable");
        document.head.appendChild(script);
      }
    }

    return () => {
      active = false;
      overlays.forEach((o) => {
        try {
          o.setMap(null);
        } catch {}
      });
      if (marker) {
        try {
          marker.setMap(null);
        } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed?.lat, parsed?.lng, apiKey, propertyName]);

  return (
    <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-rose-500" />
          <h4 className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
            Property Location &amp; Coordinates
          </h4>
        </div>
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            Open in Google Maps
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className="text-xs text-neutral-600 dark:text-neutral-300 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>{addressLabel || "Address on file"}</span>
        {parsed ? (
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
            Lat: {parsed.lat.toFixed(6)}, Lng: {parsed.lng.toFixed(6)}
          </span>
        ) : (
          <span className="text-amber-600 dark:text-amber-400 font-medium">
            No valid GPS coordinates saved
          </span>
        )}
      </div>

      {parsed && apiKey && !error && (
        <div className="w-full h-56 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-muted">
          <div ref={mapRef} className="w-full h-full" />
        </div>
      )}
    </div>
  );
}
