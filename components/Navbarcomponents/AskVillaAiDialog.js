"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
  Square,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  askVillaAi,
  runNaturalLanguageSearch,
} from "@/lib/API/Ai/AiAssistant";

const SUGGESTED_QUESTIONS = [
  "What needs my attention today?",
  "Show pending host inquiries.",
  "Which support tickets are overdue?",
  "Summarize today's bookings.",
  "Which properties are waiting for approval?",
  "Why did revenue decrease this week?",
  "Show unresolved disputes.",
  "Which payouts need manual review?",
];

const NL_EXAMPLES = [
  "Cancelled villa bookings from last week",
  "New cottage inquiries from Pune",
  "Unpaid bookings from this month",
  "Urgent disputes above ₹10,000",
  "Owners with pending property reviews",
];

export default function AskVillaAiDialog() {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("chat"); // "chat" | "search"

  // Chat state
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const abortRef = useRef(null);

  // NL Search state
  const [nlQuery, setNlQuery] = useState("");
  const [nlBusy, setNlBusy] = useState(false);
  const [nlError, setNlError] = useState(null);
  const [nlResult, setNlResult] = useState(null);
  const [nlPage, setNlPage] = useState(1);

  const stopGeneration = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setChatBusy(false);
    setNlBusy(false);
  };

  const resetChat = () => {
    stopGeneration();
    setMessages([]);
    setQuestion("");
    setChatError(null);
  };

  const sendQuestion = async (rawText) => {
    const q = String(rawText ?? question).trim();
    if (!q || chatBusy) return;

    const nextHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setQuestion("");
    setChatError(null);
    setChatBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await askVillaAi({
        question: q,
        history: nextHistory,
        signal: controller.signal,
      });

      if (res?.success && res?.data?.answer) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: res.data.answer,
            sources: res.data.sources || [],
            toolsUsed: res.data.toolsUsed || [],
            timePeriod: res.data.timePeriod || "",
            usage: res.data.usage || null,
            model: res.data.model || "",
          },
        ]);
      } else {
        setChatError(
          res?.code === "AI_NOT_CONFIGURED"
            ? "Gemini is not configured on the backend yet. Set GEMINI_API_KEY in villa-backend environment variables."
            : res?.message || "Could not get a response from Villa AI."
        );
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setChatError(err?.message || "Request failed. Please retry.");
      }
    } finally {
      abortRef.current = null;
      setChatBusy(false);
    }
  };

  const executeNlSearch = async (overrideQuery, targetPage = 1) => {
    const q = String(overrideQuery ?? nlQuery).trim();
    if (!q || nlBusy) return;

    setNlQuery(q);
    setNlPage(targetPage);
    setNlError(null);
    setNlBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await runNaturalLanguageSearch({
        query: q,
        page: targetPage,
        limit: 8,
        signal: controller.signal,
      });
      if (res?.success && res?.data) {
        setNlResult(res.data);
      } else {
        setNlError(
          res?.code === "AI_NOT_CONFIGURED"
            ? "Gemini is not configured on the backend yet. Set GEMINI_API_KEY in villa-backend environment variables."
            : res?.message || "Natural language search failed."
        );
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setNlError(err?.message || "Search failed.");
      }
    } finally {
      abortRef.current = null;
      setNlBusy(false);
    }
  };

  const handleCopy = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(-1), 1500);
    } catch {}
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ask Villa AI"
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Ask Villa AI</span>
      </button>

      {/* Centered Dialog Modal — NOT Sheet */}
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) stopGeneration();
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-2xl h-[82vh] max-h-[720px] flex flex-col p-0 overflow-hidden bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <DialogHeader className="px-4 py-3 border-b border-slate-200 dark:border-slate-700/80 shrink-0 text-left">
            <div className="flex items-center justify-between gap-2 pr-6">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1E293B] dark:text-slate-200" />
                <DialogTitle className="text-sm font-bold text-slate-900 dark:text-white">
                  Villa AI Assistant
                </DialogTitle>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-500">
                  Read-Only · Advisory
                </span>
              </div>
              {activeTab === "chat" && messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetChat}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <MessageSquarePlus className="w-3 h-3" />
                  New Chat
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  activeTab === "chat"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                    : "bg-slate-100 dark:bg-[#0F172A]/70 text-slate-600 dark:text-slate-300"
                }`}
              >
                Assistant Chat
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("search")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  activeTab === "search"
                    ? "bg-[#1E293B] text-white dark:bg-[#334155]"
                    : "bg-slate-100 dark:bg-[#0F172A]/70 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Search className="w-3 h-3" />
                Natural Language Search
              </button>
            </div>
          </DialogHeader>

          {activeTab === "chat" ? (
            <>
              <ScrollArea className="flex-1 min-h-0 px-4 py-3">
                {messages.length === 0 ? (
                  <div className="space-y-3 py-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ask about live bookings, inquiries, overdue tickets, disputes, payout reviews, or revenue trends. Tool calls are strictly read-only.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendQuestion(q)}
                          className="text-left p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:border-slate-400 text-xs text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pb-2">
                    {messages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl text-xs leading-relaxed space-y-2 ${
                          m.role === "user"
                            ? "bg-[#1E293B] text-white ml-8"
                            : "bg-slate-50 dark:bg-[#0F172A]/70 border border-slate-200 dark:border-slate-700 mr-4"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{m.content}</div>

                        {m.role === "assistant" && (
                          <>
                            {Array.isArray(m.sources) && m.sources.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                                {m.sources.map((src, sIdx) => (
                                  <Link
                                    key={sIdx}
                                    href={src.href}
                                    onClick={() => setOpen(false)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-400"
                                  >
                                    {src.label}
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </Link>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                              <span className="truncate">
                                {m.timePeriod}
                                {m.toolsUsed?.length ? ` · Tools: ${m.toolsUsed.join(", ")}` : ""}
                                {m.usage?.totalTokens ? ` · ${m.usage.totalTokens} tok` : ""}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(m.content, idx)}
                                className="inline-flex items-center gap-0.5 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                              >
                                {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                {copiedIdx === idx ? "Copied" : "Copy"}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                    {chatBusy && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0F172A]/60 border border-slate-200 dark:border-slate-700 mr-8 flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Querying read-only Villa data &amp; summarizing...</span>
                      </div>
                    )}
                  </div>
                )}

                {chatError && (
                  <div className="mt-2 p-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-start justify-between gap-2">
                    <span className="flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      {chatError}
                    </span>
                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => sendQuestion(messages[messages.length - 1]?.content)}
                        className="font-semibold underline shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}
              </ScrollArea>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(question);
                }}
                className="p-3 border-t border-slate-200 dark:border-slate-700/80 flex items-center gap-2 shrink-0"
              >
                <Input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask Villa AI about bookings, inquiries, tickets, disputes, payouts..."
                  className="text-xs h-9 bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700"
                />
                {chatBusy ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!question.trim()}
                    className="h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] dark:hover:bg-[#475569] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Ask
                  </button>
                )}
              </form>
            </>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeNlSearch(nlQuery, 1);
                }}
                className="p-3 border-b border-slate-200 dark:border-slate-700/80 flex items-center gap-2 shrink-0"
              >
                <Input
                  value={nlQuery}
                  onChange={(e) => setNlQuery(e.target.value)}
                  placeholder="e.g. Cancelled villa bookings from last week..."
                  className="text-xs h-9 bg-slate-50 dark:bg-[#0F172A]/80 border-slate-200 dark:border-slate-700"
                />
                {nlBusy ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="h-9 px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!nlQuery.trim()}
                    className="h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-[#334155] dark:bg-[#334155] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search
                  </button>
                )}
              </form>

              <ScrollArea className="flex-1 min-h-0 px-4 py-3">
                {!nlResult && !nlBusy && !nlError && (
                  <div className="space-y-2 py-2">
                    <p className="text-xs text-slate-500">
                      Translates natural language into strictly validated allowlisted business filters — never raw database queries.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {NL_EXAMPLES.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => executeNlSearch(ex, 1)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]/60 hover:border-slate-400 text-xs cursor-pointer"
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {nlError && (
                  <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                    {nlError}
                  </div>
                )}

                {nlResult?.needsClarification && (
                  <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-300">
                    <strong>Clarification needed:</strong> {nlResult.clarificationQuestion}
                  </div>
                )}

                {nlResult && !nlResult.needsClarification && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 flex-wrap">
                      <span>
                        Found <strong className="text-slate-900 dark:text-white">{nlResult.total}</strong>{" "}
                        {nlResult.entity} ({nlResult.periodLabel})
                      </span>
                      <span className="font-mono text-[10px] bg-slate-100 dark:bg-[#0F172A] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                        {JSON.stringify(nlResult.appliedFilters)}
                      </span>
                    </div>

                    {nlResult.records?.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">No matching records found.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {nlResult.records.map((r) => (
                          <Link
                            key={r.id}
                            href={r.href}
                            onClick={() => setOpen(false)}
                            className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0F172A]/60 hover:border-slate-400 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {r.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">{r.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {r.status && (
                                <span className="px-1.5 py-0.5 rounded bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[10px] capitalize">
                                  {String(r.status).replace(/_/g, " ")}
                                </span>
                              )}
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}

                    {nlResult.total > (nlResult.limit || 8) && (
                      <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                        <span>Page {nlPage}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={nlPage <= 1 || nlBusy}
                            onClick={() => executeNlSearch(nlQuery, nlPage - 1)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={nlPage * (nlResult.limit || 8) >= nlResult.total || nlBusy}
                            onClick={() => executeNlSearch(nlQuery, nlPage + 1)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </ScrollArea>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
