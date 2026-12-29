"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Tag,
  UserPlus,
  X,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast-provider";
import { subscribeAdminEvents } from "@/lib/Socket/socketClient";
import { getAdminStaffList } from "@/lib/API/HostInquiry/HostInquiry";
import {
  getWhatsAppSummary,
  listWhatsAppConversations,
  getWhatsAppConversationDetail,
  startWhatsAppConversation,
  listWhatsAppMessages,
  markWhatsAppConversationRead,
  sendWhatsAppReply,
  sendWhatsAppTemplateReply,
  updateWhatsAppConversation,
  addWhatsAppInternalNote,
  convertWhatsAppToHostInquiry,
  getWhatsAppTemplatesAndQuickReplies,
  uploadWhatsAppMedia,
} from "@/lib/API/WhatsApp/WhatsApp";
import WhatsAppMediaViewer from "@/components/WhatsApp/WhatsAppMediaViewer";
import {
  NewChatDialog,
  TemplateSenderDialog,
  ConvertInquiryDialog,
} from "@/components/WhatsApp/WhatsAppDialogs";

function formatShortTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  return isToday
    ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatWindowRemaining(remainingMs) {
  if (!remainingMs || remainingMs <= 0) return "24h window closed";
  const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
  const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hrs}h ${mins}m left`;
}

function initialsOf(name) {
  const clean = String(name || "WA").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function StatusTick({ status, error }) {
  if (status === "read") {
    return <CheckCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" title="Read" />;
  }
  if (status === "delivered") {
    return <CheckCheck className="w-3.5 h-3.5 text-slate-300 shrink-0" title="Delivered" />;
  }
  if (status === "sent") {
    return <Check className="w-3.5 h-3.5 text-slate-300 shrink-0" title="Sent" />;
  }
  if (status === "failed") {
    return (
      <span
        title={error?.message || error?.title || "Delivery failed"}
        className="inline-flex items-center text-rose-300 shrink-0"
      >
        <AlertCircle className="w-3.5 h-3.5" />
      </span>
    );
  }
  return <Clock className="w-3 h-3 text-slate-300 shrink-0" />;
}

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "open", label: "Open" },
  { id: "pending", label: "Pending" },
  { id: "resolved", label: "Resolved" },
];

export default function WhatsAppInboxPage() {
  const { addToast } = useToast();
  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const activeIdRef = useRef(null);
  const deepLinkHandledRef = useRef(false);

  const [summary, setSummary] = useState({
    totalConversations: 0,
    openCount: 0,
    pendingCount: 0,
    resolvedCount: 0,
    unreadConversations: 0,
    totalUnreadMessages: 0,
    within24hCount: 0,
  });

  const [conversations, setConversations] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMoreConvos, setHasMoreConvos] = useState(false);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [convoError, setConvoError] = useState(null);

  const [statusTab, setStatusTab] = useState("all");
  const [assignedFilter, setAssignedFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [activeId, setActiveId] = useState(null);
  const [activeConvo, setActiveConvo] = useState(null);
  const [context, setContext] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMoreMsgs, setHasMoreMsgs] = useState(false);
  const [nextBefore, setNextBefore] = useState(null);
  const [loadingThread, setLoadingThread] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showContext, setShowContext] = useState(true);

  const [templates, setTemplates] = useState([]);
  const [quickReplies, setQuickReplies] = useState([]);
  const [staffList, setStaffList] = useState([]);

  const [noteInput, setNoteInput] = useState("");
  const [labelInput, setLabelInput] = useState("");

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [modalBusy, setModalBusy] = useState(false);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadBootstrap = useCallback(async () => {
    const [sumRes, tplRes, staffRes] = await Promise.all([
      getWhatsAppSummary(),
      getWhatsAppTemplatesAndQuickReplies(),
      getAdminStaffList().catch(() => null),
    ]);
    if (sumRes?.success && sumRes?.data) setSummary(sumRes.data);
    if (tplRes?.success && tplRes?.data) {
      setTemplates(Array.isArray(tplRes.data.templates) ? tplRes.data.templates : []);
      setQuickReplies(Array.isArray(tplRes.data.quickReplies) ? tplRes.data.quickReplies : []);
    }
    const staffRows = staffRes?.data || staffRes?.admins || [];
    if (Array.isArray(staffRows)) setStaffList(staffRows);
  }, []);

  const loadConversations = useCallback(
    async (targetPage = 1, append = false) => {
      if (!append) setLoadingConvos(true);
      setConvoError(null);
      const res = await listWhatsAppConversations({
        page: targetPage,
        limit: 25,
        search: debouncedSearch,
        status: statusTab === "unread" ? "all" : statusTab,
        unreadOnly: statusTab === "unread",
        assignedTo: assignedFilter,
      });
      if (res?.success) {
        const rows = Array.isArray(res.data) ? res.data : [];
        setConversations((prev) => (append ? [...prev, ...rows] : rows));
        setHasMoreConvos(
          Boolean(res.pagination && res.pagination.page < res.pagination.totalPages)
        );
      } else {
        setConvoError(res?.message || "Failed to load WhatsApp conversations");
      }
      setLoadingConvos(false);
    },
    [debouncedSearch, statusTab, assignedFilter]
  );

  const openConversation = useCallback(async (id) => {
    if (!id) return;
    setActiveId(id);
    setLoadingThread(true);
    setShowQuickReplies(false);
    const [detailRes, msgRes] = await Promise.all([
      getWhatsAppConversationDetail(id),
      listWhatsAppMessages(id, { limit: 50 }),
    ]);
    if (detailRes?.success && detailRes?.data) {
      setActiveConvo(detailRes.data.conversation);
      setContext(detailRes.data.context);
      if (detailRes.data.conversation?.unreadCount > 0) {
        markWhatsAppConversationRead(id).then(() => {
          setConversations((prev) =>
            prev.map((c) => (c._id === id ? { ...c, unreadCount: 0 } : c))
          );
          getWhatsAppSummary().then((s) => s?.success && s?.data && setSummary(s.data));
        });
      }
    }
    if (msgRes?.success) {
      setMessages(Array.isArray(msgRes.data) ? msgRes.data : []);
      setHasMoreMsgs(Boolean(msgRes.hasMore));
      setNextBefore(msgRes.nextBefore || null);
    }
    setLoadingThread(false);
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }, 80);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadBootstrap();
    });
    return () => {
      active = false;
    };
  }, [loadBootstrap]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadConversations(1, false);
    });
    return () => {
      active = false;
    };
  }, [loadConversations]);

  // Deep-link auto-open from Host Inquiries, Activity, Support, Disputes, Bookings, etc.
  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const phoneParam = params.get("phone") || "";
    if (!phoneParam.trim()) return;
    deepLinkHandledRef.current = true;

    const nameParam = params.get("name") || "";
    const draftParam = params.get("draft") || "";

    Promise.resolve().then(async () => {
      const res = await startWhatsAppConversation({
        phone: phoneParam.trim(),
        name: nameParam.trim(),
      });
      if (res?.success && res?.data?.conversation) {
        const convo = res.data.conversation;
        setConversations((prev) => [convo, ...prev.filter((c) => c._id !== convo._id)]);
        await openConversation(convo._id);
        if (draftParam.trim() && convo.windowMeta?.isOpen) {
          setReplyText(draftParam.trim());
        } else if (!convo.windowMeta?.isOpen) {
          setTemplateOpen(true);
        }
      } else {
        addToast({
          title: "Could Not Open Chat",
          description: res?.message || "Invalid phone number in link.",
          variant: "destructive",
        });
      }
      // Clean URL so refresh doesn't re-trigger modal popups
      window.history.replaceState({}, "", window.location.pathname);
    });
  }, [openConversation, addToast]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    const unsub = subscribeAdminEvents(({ event, data }) => {
      if (
        event !== "whatsapp_message_received" &&
        event !== "whatsapp_message_sent" &&
        event !== "whatsapp_status_updated" &&
        event !== "whatsapp_conversation_updated"
      ) {
        return;
      }

      if (event === "whatsapp_status_updated" && data?.messageId) {
        setMessages((prev) =>
          prev.map((m) =>
            m._id === data.messageId || (data.wamid && m.wamid === data.wamid)
              ? { ...m, status: data.status, error: data.error || m.error }
              : m
          )
        );
        return;
      }

      const incomingConvo = data?.conversation;
      const incomingMsg = data?.message;

      if (incomingConvo?._id) {
        setConversations((prev) => {
          const rest = prev.filter((c) => c._id !== incomingConvo._id);
          return [incomingConvo, ...rest];
        });
        if (activeIdRef.current === incomingConvo._id) {
          setActiveConvo(incomingConvo);
          if (event === "whatsapp_message_received" && incomingConvo.unreadCount > 0) {
            markWhatsAppConversationRead(incomingConvo._id).catch(() => {});
          }
        }
      }

      if (incomingMsg?._id && activeIdRef.current === data?.conversationId) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === incomingMsg._id)) return prev;
          return [...prev, incomingMsg];
        });
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
        }, 60);
      }

      getWhatsAppSummary().then((s) => s?.success && s?.data && setSummary(s.data));
    });

    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, []);

  const handleLoadOlderMessages = async () => {
    if (!activeId || !nextBefore) return;
    const res = await listWhatsAppMessages(activeId, { limit: 50, before: nextBefore });
    if (res?.success) {
      const older = Array.isArray(res.data) ? res.data : [];
      setMessages((prev) => [...older, ...prev]);
      setHasMoreMsgs(Boolean(res.hasMore));
      setNextBefore(res.nextBefore || null);
    }
  };

  const handleSendText = async () => {
    if (!activeId || !replyText.trim() || sending) return;
    setSending(true);
    const textToSend = replyText.trim();
    const res = await sendWhatsAppReply(activeId, { text: textToSend });
    if (res?.success && res?.data?.message) {
      setReplyText("");
      setMessages((prev) =>
        prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
      );
      if (res.data.conversation) {
        setActiveConvo(res.data.conversation);
        setConversations((prev) => [
          res.data.conversation,
          ...prev.filter((c) => c._id !== res.data.conversation._id),
        ]);
      }
      if (res.mocked) {
        addToast({
          title: "Saved Locally",
          description: "Message saved in the inbox preview (not sent externally).",
          variant: "default",
        });
      }
      setTimeout(() => messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" }), 50);
    } else if (res?.code === "OUTSIDE_24H_WINDOW") {
      addToast({
        title: "24-Hour Window Closed",
        description: res.message || "Use an approved template message.",
        variant: "destructive",
      });
      setTemplateOpen(true);
    } else {
      addToast({
        title: "Message Failed",
        description: res?.message || "Could not send WhatsApp reply.",
        variant: "destructive",
      });
      if (res?.data?.message) {
        setMessages((prev) =>
          prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
        );
      }
    }
    setSending(false);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeId) return;
    if (file.size > 16 * 1024 * 1024) {
      addToast({
        title: "File Too Large",
        description: "WhatsApp supports attachments up to 16 MB.",
        variant: "destructive",
      });
      return;
    }
    setSending(true);
    const res = await uploadWhatsAppMedia(activeId, file, replyText.trim());
    if (res?.success && res?.data?.message) {
      setReplyText("");
      setMessages((prev) =>
        prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
      );
      if (res.data.conversation) setActiveConvo(res.data.conversation);
      addToast({ title: "Attachment Sent", description: file.name, variant: "success" });
    } else {
      addToast({
        title: "Upload Failed",
        description: res?.message || "Could not send file.",
        variant: "destructive",
      });
    }
    setSending(false);
  };

  const handleSendTemplate = async (payload) => {
    if (!activeId) return;
    setModalBusy(true);
    const res = await sendWhatsAppTemplateReply(activeId, payload);
    if (res?.success && res?.data?.message) {
      setTemplateOpen(false);
      setMessages((prev) =>
        prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
      );
      if (res.data.conversation) {
        setActiveConvo(res.data.conversation);
        setConversations((prev) => [
          res.data.conversation,
          ...prev.filter((c) => c._id !== res.data.conversation._id),
        ]);
      }
      addToast({
        title: res.mocked ? "Template Saved Locally" : "Template Sent",
        description: payload.templateName,
        variant: "success",
      });
    } else {
      addToast({
        title: "Template Failed",
        description: res?.message || "Failed to send approved template.",
        variant: "destructive",
      });
    }
    setModalBusy(false);
  };

  const handleStartChat = async ({ phone, name }, onReset) => {
    setModalBusy(true);
    const res = await startWhatsAppConversation({ phone, name });
    if (res?.success && res?.data?.conversation) {
      const convo = res.data.conversation;
      setNewChatOpen(false);
      onReset?.();
      if (statusTab !== "all" && statusTab !== convo.status) {
        setStatusTab("all");
      } else {
        setConversations((prev) => [convo, ...prev.filter((c) => c._id !== convo._id)]);
      }
      openConversation(convo._id);
      if (!convo.windowMeta?.isOpen) {
        setTemplateOpen(true);
      }
    } else {
      addToast({
        title: "Invalid Number",
        description: res?.message || "Please enter a valid 10–15 digit phone number.",
        variant: "destructive",
      });
    }
    setModalBusy(false);
  };

  const handlePatchConversation = async (patch) => {
    if (!activeId) return;
    const res = await updateWhatsAppConversation(activeId, patch);
    if (res?.success && res?.data) {
      setActiveConvo(res.data);
      setConversations((prev) => {
        if (
          statusTab !== "all" &&
          statusTab !== "unread" &&
          res.data.status !== statusTab
        ) {
          return prev.filter((c) => c._id !== activeId);
        }
        return prev.map((c) => (c._id === activeId ? res.data : c));
      });
      getWhatsAppSummary().then((s) => s?.success && s?.data && setSummary(s.data));
    } else {
      addToast({
        title: "Update Failed",
        description: res?.message || "Could not update conversation.",
        variant: "destructive",
      });
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!activeId || !noteInput.trim()) return;
    const res = await addWhatsAppInternalNote(activeId, noteInput.trim());
    if (res?.success && res?.data) {
      setNoteInput("");
      setActiveConvo(res.data);
      addToast({ title: "Internal Note Added", description: "Visible only to admins.", variant: "success" });
    }
  };

  const handleAddLabel = async (e) => {
    e.preventDefault();
    const tag = labelInput.trim().toLowerCase();
    if (!tag || !activeConvo) return;
    const next = [...new Set([...(activeConvo.labels || []), tag])];
    setLabelInput("");
    await handlePatchConversation({ labels: next });
  };

  const handleRemoveLabel = async (tag) => {
    if (!activeConvo) return;
    const next = (activeConvo.labels || []).filter((l) => l !== tag);
    await handlePatchConversation({ labels: next });
  };

  const handleConvertInquiry = async (payload) => {
    if (!activeId) return;
    setModalBusy(true);
    const res = await convertWhatsAppToHostInquiry(activeId, payload);
    if (res?.success && res?.data?.conversation) {
      setConvertOpen(false);
      setActiveConvo(res.data.conversation);
      setConversations((prev) =>
        prev.map((c) => (c._id === activeId ? res.data.conversation : c))
      );
      getWhatsAppConversationDetail(activeId).then(
        (d) => d?.success && d?.data?.context && setContext(d.data.context)
      );
      addToast({
        title: "Host Inquiry Created",
        description: "Added to Host Inquiries pipeline.",
        variant: "success",
      });
    } else {
      addToast({
        title: "Conversion Failed",
        description: res?.message || "Could not create host inquiry.",
        variant: "destructive",
      });
    }
    setModalBusy(false);
  };

  const windowOpen = Boolean(activeConvo?.windowMeta?.isOpen);

  const visibleLinkedLabel = useMemo(() => {
    const k = activeConvo?.linkedEntity?.kind;
    if (k === "owner") return { label: "Owner", href: "/property-owner" };
    if (k === "user") return { label: "Guest", href: "/activity" };
    if (k === "host_inquiry") return { label: "Host Lead", href: "/host-inquiries" };
    return null;
  }, [activeConvo]);

  return (
    <div className="h-[calc(100vh-44px)] flex flex-col bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Header Bar */}
      <header className="px-3 sm:px-4 py-2 bg-white dark:bg-[#1E293B] border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold leading-tight truncate">
                WhatsApp Business Inbox
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 tabular-nums">
                {summary.unreadConversations || 0} unread
              </span>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[0.6875rem] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70">
                +91 75881 66017
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            aria-label="Refresh inbox"
            onClick={() => {
              loadBootstrap();
              loadConversations(1, false);
            }}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Pane: Conversation List */}
        <aside
          className={`${
            activeConvo ? "hidden sm:flex" : "flex"
          } w-full sm:w-80 lg:w-[320px] border-r border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] flex-col shrink-0`}
        >
          <div className="p-2.5 space-y-2 border-b border-slate-200/80 dark:border-slate-700/80 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, phone, message..."
                className="h-8 pl-8 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {FILTER_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(t.id);
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded-md text-[0.6875rem] font-semibold whitespace-nowrap cursor-pointer ${
                    statusTab === t.id
                      ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                      : "bg-slate-100 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by assignment"
              value={assignedFilter}
              onChange={(e) => {
                setAssignedFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-[11px] font-medium"
            >
              <option value="all">All Assignees</option>
              <option value="me">Assigned to Me</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            {loadingConvos && conversations.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                Loading conversations...
              </div>
            ) : convoError ? (
              <div className="p-4 text-center text-xs text-rose-600 space-y-2">
                <p>{convoError}</p>
                <button
                  type="button"
                  onClick={() => loadConversations(1, false)}
                  className="px-2.5 py-1 rounded border border-rose-300 font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <MessageCircle className="w-7 h-7 mx-auto opacity-40" />
                <p className="font-semibold">No WhatsApp chats yet</p>
                <p className="text-[11px]">
                  Incoming guest and host messages will appear here live.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {conversations.map((c) => {
                  const selected = c._id === activeId;
                  return (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => openConversation(c._id)}
                      className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                        selected
                          ? "bg-slate-100 dark:bg-[#0F172A]/90 border-l-2 border-[#1E293B] dark:border-emerald-400"
                          : "hover:bg-slate-50 dark:hover:bg-[#0F172A]/50"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center">
                          {initialsOf(c.contactName || c.profileName || c.phoneDisplay)}
                        </div>
                        {c.windowMeta?.isOpen && (
                          <span
                            title="24h reply window open"
                            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1E293B]"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                            {c.contactName || c.phoneDisplay || c.waId}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                            {formatShortTime(c.lastMessageAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {c.lastMessageDirection === "outbound" ? "You: " : ""}
                            {c.lastMessageText || "No messages"}
                          </p>
                          {c.unreadCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-bold tabular-nums shrink-0">
                              {c.unreadCount > 99 ? "99+" : c.unreadCount}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 flex-wrap pt-0.5">
                          <span
                            className={`px-1.5 py-0 rounded text-[10px] capitalize font-medium ${
                              c.status === "resolved"
                                ? "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                : c.status === "pending"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                            }`}
                          >
                            {c.status}
                          </span>
                          {c.linkedEntity?.kind && (
                            <span className="px-1.5 py-0 rounded text-[10px] bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 capitalize">
                              {String(c.linkedEntity.kind).replace(/_/g, " ")}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {hasMoreConvos && (
                  <div className="p-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        const next = page + 1;
                        setPage(next);
                        loadConversations(next, true);
                      }}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      Load more conversations
                    </button>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </aside>

        {/* Center Pane: Chat Thread */}
        <section
          className={`${
            activeConvo ? "flex" : "hidden sm:flex"
          } flex-1 min-w-0 flex-col bg-[#F1F5F9] dark:bg-[#0B1220]`}
        >
          {!activeConvo ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-500 dark:text-slate-400 space-y-2">
              <MessageCircle className="w-10 h-10 opacity-30" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Select a conversation to reply
              </p>
              <p className="text-xs max-w-sm">
                Messages sent to +91 75881 66017 route straight here with customer context, bookings, and approved Meta templates.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-3 sm:px-4 py-2 bg-white dark:bg-[#1E293B] border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => {
                      setActiveId(null);
                      setActiveConvo(null);
                    }}
                    className="sm:hidden p-1 rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-bold truncate">
                      {activeConvo.contactName || activeConvo.phoneDisplay}
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                        windowOpen
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                          : "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                      }`}
                    >
                      <Clock className="w-2.5 h-2.5" />
                      {formatWindowRemaining(activeConvo.windowMeta?.remainingMs)}
                    </span>
                    {activeConvo.optedOut && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                        Opted Out
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {activeConvo.phoneDisplay || `+${activeConvo.waId}`}
                  </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                  <select
                    aria-label="Conversation status"
                    value={activeConvo.status || "open"}
                    onChange={(e) => handlePatchConversation({ status: e.target.value })}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs font-medium"
                  >
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="resolved">Resolved</option>
                  </select>

                  <select
                    aria-label="Assign conversation"
                    value={activeConvo.assignedTo || "unassigned"}
                    onChange={(e) => handlePatchConversation({ assignedTo: e.target.value })}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-xs font-medium max-w-[140px]"
                  >
                    <option value="unassigned">Unassigned</option>
                    {staffList.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.fullName || s.name || s.email}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowContext((v) => !v)}
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Toggle customer context"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Message Feed */}
              <ScrollArea className="flex-1 min-h-0 px-3 sm:px-4 py-3">
                {loadingThread ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                    Loading messages...
                  </div>
                ) : (
                  <div className="space-y-2 max-w-3xl mx-auto">
                    {hasMoreMsgs && (
                      <div className="text-center pb-2">
                        <button
                          type="button"
                          onClick={handleLoadOlderMessages}
                          className="px-3 py-1 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[11px] font-semibold cursor-pointer"
                        >
                          Load older messages
                        </button>
                      </div>
                    )}

                    {messages.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-8">
                        No messages recorded yet. Send an approved template to start the conversation.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const isOut = m.direction === "outbound";
                        return (
                          <div
                            key={m._id}
                            className={`flex ${isOut ? "justify-end" : "justify-start"}`}
                          >
                            <div
                              className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3 py-2 text-xs shadow-2xs space-y-1 ${
                                isOut
                                  ? "bg-[#1E293B] text-white dark:bg-[#334155] rounded-tr-sm"
                                  : "bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-sm"
                              }`}
                            >
                              {m.type === "template" && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-white/15 text-[10px] font-semibold">
                                  <FileText className="w-2.5 h-2.5" />
                                  Template: {m.templateName}
                                </span>
                              )}

                              {m.media?.id && (
                                <WhatsAppMediaViewer type={m.type} media={m.media} />
                              )}

                              {m.type === "location" && m.location?.latitude != null && (
                                <a
                                  href={`https://maps.google.com/?q=${m.location.latitude},${m.location.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline font-medium"
                                >
                                  <MapPin className="w-3.5 h-3.5" />
                                  {m.text || "Open in Google Maps"}
                                </a>
                              )}

                              {m.text && m.type !== "location" && (
                                <p className="whitespace-pre-wrap leading-relaxed break-words">
                                  {m.text}
                                </p>
                              )}

                              <div
                                className={`flex items-center justify-end gap-1 text-[10px] ${
                                  isOut ? "text-slate-300" : "text-slate-400"
                                }`}
                              >
                                {isOut && m.sentByAdmin?.name && (
                                  <span className="truncate max-w-[100px]">{m.sentByAdmin.name} ·</span>
                                )}
                                <span className="tabular-nums">{formatShortTime(m.timestamp)}</span>
                                {isOut && <StatusTick status={m.status} error={m.error} />}
                              </div>
                              {isOut && m.status === "failed" && (m.error?.message || m.error?.title) && (
                                <p className="text-[10px] text-rose-200 border-t border-white/15 pt-1">
                                  {m.error.message || m.error.title}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Composer */}
              <div className="p-2.5 sm:p-3 bg-white dark:bg-[#1E293B] border-t border-slate-200 dark:border-slate-700/80 space-y-2 shrink-0">
                {!windowOpen && (
                  <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <span>
                      24-hour customer reply window is closed. Send an approved Meta template to re-open chat.
                    </span>
                    <button
                      type="button"
                      onClick={() => setTemplateOpen(true)}
                      className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Send Template
                    </button>
                  </div>
                )}

                {showQuickReplies && quickReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {quickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={() => {
                          setReplyText(qr.text);
                          setShowQuickReplies(false);
                        }}
                        className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] hover:border-slate-400 text-[11px] font-medium cursor-pointer"
                      >
                        {qr.title}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,audio/mpeg,audio/ogg,audio/mp4,video/mp4"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    disabled={!windowOpen || sending}
                    title="Attach image, PDF, audio, or video"
                    aria-label="Attach file"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!windowOpen}
                    title="Quick replies"
                    aria-label="Quick replies"
                    onClick={() => setShowQuickReplies((v) => !v)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Send approved template"
                    aria-label="Send template"
                    onClick={() => setTemplateOpen(true)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                  </button>

                  <Textarea
                    rows={1}
                    disabled={!windowOpen || sending}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendText();
                      }
                    }}
                    placeholder={
                      windowOpen
                        ? "Type a WhatsApp reply... (Enter to send)"
                        : "Use Send Template above while 24h window is closed"
                    }
                    className="min-h-[38px] max-h-28 text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 resize-none flex-1"
                  />

                  <button
                    type="button"
                    disabled={!windowOpen || !replyText.trim() || sending}
                    onClick={handleSendText}
                    aria-label="Send message"
                    className="h-9 px-3.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right Pane: Customer Context & Team Notes */}
        {activeConvo && showContext && (
          <aside className="hidden xl:flex w-80 border-l border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] flex-col shrink-0">
            <ScrollArea className="flex-1 min-h-0 p-3.5">
              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white">Contact Details</h3>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeConvo.phoneDisplay || activeConvo.waId);
                        addToast({ title: "Copied", description: activeConvo.phoneDisplay, variant: "default" });
                      }}
                      className="text-[11px] inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    {activeConvo.phoneDisplay || `+${activeConvo.waId}`}
                  </p>
                  {visibleLinkedLabel ? (
                    <Link
                      href={visibleLinkedLabel.href}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-semibold"
                    >
                      View {visibleLinkedLabel.label} Profile
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConvertOpen(true)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#0F172A] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Convert to Host Inquiry
                    </button>
                  )}
                </div>

                {/* Labels */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                  <p className="font-bold flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    Labels
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {(activeConvo.labels || []).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveLabel(tag)}
                          className="hover:text-rose-500 cursor-pointer"
                          aria-label={`Remove ${tag}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <form onSubmit={handleAddLabel} className="flex gap-1">
                    <Input
                      value={labelInput}
                      onChange={(e) => setLabelInput(e.target.value)}
                      placeholder="Add label (vip, refund...)"
                      className="h-7 text-[11px] bg-slate-50 dark:bg-[#0F172A]"
                    />
                    <button
                      type="submit"
                      className="px-2 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* Recent Bookings */}
                {Array.isArray(context?.recentBookings) && context.recentBookings.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                    <p className="font-bold">Recent Bookings</p>
                    <div className="space-y-1.5">
                      {context.recentBookings.map((b) => (
                        <Link
                          key={b._id}
                          href={`/booking?search=${encodeURIComponent(b.bookingReference || "")}`}
                          className="block p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:border-slate-400"
                        >
                          <div className="flex justify-between gap-2 font-semibold">
                            <span>{b.bookingReference || "Booking"}</span>
                            <span className="tabular-nums">
                              ₹{Number(b.pricing?.totalAmount || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 truncate">
                            {b.propertyName} · {b.bookingStatus}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Internal Team Notes */}
                <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                  <p className="font-bold">Internal Notes (Team Only)</p>
                  <form onSubmit={handleAddNote} className="space-y-1.5">
                    <Textarea
                      rows={2}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add note (never sent to guest)..."
                      className="text-xs bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="submit"
                      disabled={!noteInput.trim()}
                      className="w-full py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Save Internal Note
                    </button>
                  </form>
                  <div className="space-y-1.5">
                    {(activeConvo.internalNotes || [])
                      .slice()
                      .reverse()
                      .map((n, idx) => (
                        <div
                          key={n._id || idx}
                          className="p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/60 space-y-0.5"
                        >
                          <p className="text-[11px] whitespace-pre-wrap">{n.text}</p>
                          <p className="text-[10px] text-slate-400">
                            {n.authorName} · {formatShortTime(n.createdAt)}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </aside>
        )}
      </div>

      <NewChatDialog
        open={newChatOpen}
        onOpenChange={setNewChatOpen}
        onStart={handleStartChat}
        busy={modalBusy}
      />
      <TemplateSenderDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        templates={templates}
        onSend={handleSendTemplate}
        busy={modalBusy}
      />
      <ConvertInquiryDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        defaultName={activeConvo?.contactName || activeConvo?.phoneDisplay || ""}
        onConvert={handleConvertInquiry}
        busy={modalBusy}
      />
    </div>
  );
}
