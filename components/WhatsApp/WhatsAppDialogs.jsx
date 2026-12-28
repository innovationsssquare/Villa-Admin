"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  Send,
  UserPlus,
  MessageSquarePlus,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BaseUrl } from "@/lib/API/Baseurl";

export function SetupStatusDialog({ open, onOpenChange, configStatus }) {
  const [copied, setCopied] = useState(false);

  const webhookUrl = useMemo(() => {
    const cleanBase = String(BaseUrl || "https://api.thevillacamp.in/api/v1").replace(/\/+$/, "");
    return `${cleanBase}/WhatsApp/webhook`;
  }, []);

  const copyWebhook = async () => {
    try {
      await navigator.clipboard?.writeText(webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const checks = [
    {
      label: "WhatsApp Cloud API Credentials",
      ok: Boolean(configStatus?.cloudApiConfigured),
      detail: "META_WHATSAPP_PHONE_NUMBER_ID & META_WHATSAPP_ACCESS_TOKEN",
    },
    {
      label: "WhatsApp Business Account ID (Templates)",
      ok: Boolean(configStatus?.wabaConfigured),
      detail: "META_WHATSAPP_WABA_ID",
    },
    {
      label: "Webhook Verify Token",
      ok: Boolean(configStatus?.webhookVerifyTokenConfigured),
      detail: "META_WHATSAPP_WEBHOOK_VERIFY_TOKEN",
    },
    {
      label: "Webhook Signature Verification (App Secret)",
      ok: Boolean(configStatus?.appSecretConfigured),
      detail: "META_WHATSAPP_APP_SECRET",
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            WhatsApp Cloud API Setup Status
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Configure this webhook once in Meta Developer Dashboard to receive live chats and read receipts for {configStatus?.displayNumber || "+91 75881 66017"}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="space-y-1.5">
            {checks.map((c) => (
              <div
                key={c.label}
                className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60"
              >
                {c.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white">{c.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">
                    {c.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              Meta Webhook Callback URL
            </p>
            <div className="flex items-center gap-1.5">
              <Input
                readOnly
                value={webhookUrl}
                className="h-8 text-xs font-mono bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={copyWebhook}
                className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Subscribe to field <code className="px-1 rounded bg-slate-100 dark:bg-slate-800">messages</code> (and optionally <code className="px-1 rounded bg-slate-100 dark:bg-slate-800">smb_message_echoes</code> if using Coexistence).
            </p>
          </div>

          <div className="p-2.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-900 dark:text-sky-200 leading-relaxed">
            <strong>Why the phone app won&apos;t log in:</strong> A number registered directly on WhatsApp Cloud API is API-only. Use this dashboard inbox to read and reply to every customer message. Free-form replies are allowed within 24 hours of a guest&apos;s message; outside 24 hours, send an approved template.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NewChatDialog({ open, onOpenChange, onStart, busy }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!phone.trim() || busy) return;
    onStart({ phone: phone.trim(), name: name.trim() }, () => {
      setPhone("");
      setName("");
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4" />
            Start New WhatsApp Chat
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Open a conversation thread by mobile number. Initiating a message outside a 24-hour guest reply window requires an approved Meta template.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Mobile Number
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9876543210 or +91 98765 43210"
              className="h-9 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Contact Name (optional)
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Guest or Property Owner Name"
              className="h-9 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!phone.trim() || busy}
              className="px-3.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Open Chat
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TemplateSenderDialog({ open, onOpenChange, templates = [], onSend, busy }) {
  const [selectedName, setSelectedName] = useState("");
  const [params, setParams] = useState([]);
  const [customParamCount, setCustomParamCount] = useState(0);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.name === selectedName) || templates[0] || null,
    [templates, selectedName]
  );

  const varCount = useMemo(() => {
    if (!selectedTemplate) return 0;
    if (typeof selectedTemplate.variableCount === "number") {
      return selectedTemplate.variableCount;
    }
    return customParamCount;
  }, [selectedTemplate, customParamCount]);

  const previewText = useMemo(() => {
    if (!selectedTemplate?.bodyText) return "";
    return selectedTemplate.bodyText.replace(/\{\{(\d+)\}\}/g, (_, idx) => {
      const val = params[Number(idx) - 1];
      return val && String(val).trim() ? val : `{{${idx}}}`;
    });
  }, [selectedTemplate, params]);

  const handleSelectChange = (name) => {
    setSelectedName(name);
    setParams([]);
    setCustomParamCount(0);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedTemplate || busy) return;
    const finalParams = Array.from({ length: varCount }, (_, i) => String(params[i] || "").trim());
    onSend({
      templateName: selectedTemplate.name,
      languageCode: selectedTemplate.language || "en",
      parameters: finalParams,
      previewText: previewText || `[Template: ${selectedTemplate.name}]`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Send Approved WhatsApp Template</DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Approved Meta templates can be sent anytime, including outside the 24-hour customer service window.
          </DialogDescription>
        </DialogHeader>

        {templates.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No approved templates were returned yet. Verify <code className="font-mono">META_WHATSAPP_WABA_ID</code> and template permissions in Meta Business Manager.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                Select Template
              </label>
              <select
                value={selectedTemplate?.name || ""}
                onChange={(e) => handleSelectChange(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs"
              >
                {templates.map((tpl) => (
                  <option key={`${tpl.name}-${tpl.language}`} value={tpl.name}>
                    {tpl.label || tpl.name} ({tpl.category} · {tpl.language})
                  </option>
                ))}
              </select>
            </div>

            {selectedTemplate?.variableCount === null && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">Body variables (if required by template)</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCustomParamCount((n) => Math.max(0, n - 1))}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="tabular-nums w-5 text-center">{customParamCount}</span>
                  <button
                    type="button"
                    onClick={() => setCustomParamCount((n) => Math.min(8, n + 1))}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {varCount > 0 && (
              <div className="space-y-2">
                {Array.from({ length: varCount }, (_, idx) => (
                  <div key={idx} className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Variable {`{{${idx + 1}}}`}
                    </label>
                    <Input
                      value={params[idx] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setParams((prev) => {
                          const next = [...prev];
                          next[idx] = val;
                          return next;
                        });
                      }}
                      placeholder={`Value for {{${idx + 1}}}`}
                      className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
                      required
                    />
                  </div>
                ))}
              </div>
            )}

            {previewText && (
              <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 whitespace-pre-wrap text-[11px] text-slate-800 dark:text-emerald-100">
                {previewText}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Send Template
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ConvertInquiryDialog({ open, onOpenChange, defaultName, onConvert, busy }) {
  const [fullName, setFullName] = useState(defaultName || "");
  const [propertyType, setPropertyType] = useState("Luxury Villa");
  const [location, setLocation] = useState("Lonavala");
  const [bedrooms, setBedrooms] = useState("3 BHK");
  const [adminNotes, setAdminNotes] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    onConvert({
      fullName: fullName.trim() || defaultName,
      propertyType,
      location: location.trim() || "Lonavala",
      bedrooms: bedrooms.trim() || "3 BHK",
      adminNotes: adminNotes.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            Convert to Host Inquiry
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Save this WhatsApp lead directly into the Host Inquiries pipeline.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
          <div className="space-y-1">
            <label className="font-semibold">Full Name</label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={defaultName || "Lead Name"}
              className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="font-semibold">Property Type</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs"
              >
                <option value="Luxury Villa">Villa</option>
                <option value="Hotel">Hotel</option>
                <option value="Cottage">Cottage</option>
                <option value="Camping">Camping</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Bedrooms / Units</label>
              <Input
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                placeholder="3 BHK"
                className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-semibold">Location</label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lonavala / Pawna Lake / Maharashtra"
              className="h-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="space-y-1">
            <label className="font-semibold">Initial Notes</label>
            <Textarea
              rows={3}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Details shared on WhatsApp..."
              className="text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Host Inquiry
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
