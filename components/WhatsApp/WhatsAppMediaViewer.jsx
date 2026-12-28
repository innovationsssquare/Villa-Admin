"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Loader2, ImageOff } from "lucide-react";
import { fetchWhatsAppMediaBlob } from "@/lib/API/WhatsApp/WhatsApp";

export default function WhatsAppMediaViewer({ type, media }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const mediaId = media?.id || "";

  useEffect(() => {
    if (!mediaId) return;
    let active = true;
    let createdUrl = null;

    Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError(false);
      const blob = await fetchWhatsAppMediaBlob(mediaId);
      if (!active) return;
      if (!blob) {
        setError(true);
        setLoading(false);
        return;
      }
      createdUrl = URL.createObjectURL(blob);
      setObjectUrl(createdUrl);
      setLoading(false);
    });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [mediaId]);

  if (!mediaId) return null;

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3 px-2 rounded-lg bg-black/5 dark:bg-white/5 text-[11px] opacity-80">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Loading {type}...</span>
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="flex items-center gap-1.5 py-2 px-2.5 rounded-lg bg-black/5 dark:bg-white/5 text-[11px] opacity-80">
        <ImageOff className="w-3.5 h-3.5 shrink-0" />
        <span>{media?.filename || `${type} unavailable`}</span>
      </div>
    );
  }

  if (type === "image" || type === "sticker") {
    return (
      <a href={objectUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={objectUrl}
          alt={media?.caption || media?.filename || "WhatsApp image"}
          className="max-h-60 w-auto rounded-lg object-cover border border-black/10 dark:border-white/10"
        />
      </a>
    );
  }

  if (type === "audio") {
    return (
      <audio controls src={objectUrl} className="max-w-[240px] h-9">
        Audio playback unavailable
      </audio>
    );
  }

  if (type === "video") {
    return (
      <video controls src={objectUrl} className="max-h-60 rounded-lg border border-black/10">
        Video playback unavailable
      </video>
    );
  }

  return (
    <a
      href={objectUrl}
      download={media?.filename || "document"}
      className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 text-xs font-medium transition-colors"
    >
      <FileText className="w-4 h-4 shrink-0" />
      <span className="truncate max-w-[180px]">{media?.filename || "Download document"}</span>
      <Download className="w-3.5 h-3.5 shrink-0 ml-auto" />
    </a>
  );
}
