"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Clock, MessageSquare } from "lucide-react";
import Image from "next/image";
import messagesIcon from "@/public/Asset/messages.png";
import accountpending from "@/public/Asset/accountpending.png";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllTickets } from "@/lib/Redux/Slices/ticketSlice";
import { Sendmessage } from "@/lib/API/Messages/Messages";

function formatTimestamp(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapTicketToContact(ticket) {
  const senderName =
    ticket?.owner?.name ||
    ticket?.user?.fullName ||
    ticket?.user?.name ||
    ticket?.guestDetails?.name ||
    ticket?.TicketTitle ||
    ticket?.subject ||
    "Guest / Host";

  const senderEmail =
    ticket?.owner?.email ||
    ticket?.user?.email ||
    ticket?.guestDetails?.email ||
    "";

  const senderPhone =
    ticket?.owner?.phone ||
    ticket?.user?.phone ||
    ticket?.guestDetails?.phone ||
    "";

  const initialThread = ticket?.description
    ? [
        {
          id: `${ticket._id}-initial`,
          content: ticket.description,
          sender: "user",
          senderName,
          timestamp: formatTimestamp(ticket.createdAt),
        },
      ]
    : [];

  const repliesThread = Array.isArray(ticket?.replies)
    ? ticket.replies.map((reply, idx) => ({
        id: reply._id || `${ticket._id}-reply-${idx}`,
        content: reply.message || "",
        sender: reply.senderRole === "admin" ? "agent" : "user",
        senderName: reply.senderName || (reply.senderRole === "admin" ? "Admin Support" : senderName),
        timestamp: formatTimestamp(reply.repliedAt),
      }))
    : [];

  const combinedMessages = [...initialThread, ...repliesThread];
  const latest = combinedMessages[combinedMessages.length - 1];

  return {
    id: ticket._id,
    ticketId: ticket.ticketId || String(ticket._id || "").slice(-6).toUpperCase(),
    name: senderName,
    subject: ticket.subject || "Support Conversation",
    status: ticket.status || "open",
    email: senderEmail,
    phone: senderPhone,
    lastMessage: latest?.content || "No messages yet",
    lastMessageTime: latest?.timestamp || "",
    messages: combinedMessages,
  };
}

export default function MessagingInterface() {
  const { tickets, stats, loading, error } = useSelector((state) => state.tickets);
  const dispatch = useDispatch();
  const scrollRef = useRef(null);

  const [selectedContactId, setSelectedContactId] = useState(null);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [activeTab, setActiveTab] = useState("User");

  useEffect(() => {
    dispatch(fetchAllTickets(activeTab));
  }, [dispatch, activeTab]);

  const contacts = useMemo(() => {
    if (!Array.isArray(tickets)) return [];
    return tickets.map(mapTicketToContact);
  }, [tickets]);

  const selectedContact = useMemo(() => {
    if (contacts.length === 0) return null;
    return contacts.find((c) => c.id === selectedContactId) || contacts[0];
  }, [contacts, selectedContactId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [selectedContact?.id, selectedContact?.messages?.length]);

  const totalMessagesCount = stats?.total ?? contacts.length;
  const pendingResponseCount =
    stats != null
      ? (stats.open || 0) + (stats.inProgress || 0)
      : contacts.filter((c) => c.status === "open" || c.status === "in_progress").length;

  const handleSendMessage = async () => {
    const trimmed = newMessage.trim();
    if (!trimmed || !selectedContact?.id || sending) return;

    const senderName =
      typeof window !== "undefined"
        ? localStorage.getItem("fullName") || "Admin Support"
        : "Admin Support";

    try {
      setSending(true);
      setSendError("");
      const response = await Sendmessage(selectedContact.id, {
        message: trimmed,
        senderName,
      });

      if (response?.status === "success" || response?.success) {
        setNewMessage("");
        dispatch(fetchAllTickets(activeTab));
      } else {
        setSendError(response?.message || "Failed to send reply");
      }
    } catch (err) {
      setSendError(err?.message || "Error sending reply");
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollArea className="p-4 w-full h-[calc(100vh-44px)] pb-14 bg-gray-50 dark:bg-[#0F172A] text-neutral-900 dark:text-neutral-100 transition-colors">
      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <Card className="p-4 flex shadow-sm rounded-xl flex-row items-center bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100">
          <div className="bg-gray-50 dark:bg-neutral-900 p-3 rounded-xl mr-4 border border-gray-200 dark:border-neutral-800">
            <Image
              src={messagesIcon}
              alt="Conversations icon"
              className="h-6 w-6 text-gray-700 dark:text-neutral-300"
            />
          </div>
          <div className="flex-grow">
            <p className="text-gray-600 dark:text-neutral-400 font-medium text-sm">
              Total Support Threads
            </p>
            <p className="text-xl font-bold text-[#1E293B] dark:text-white">
              {totalMessagesCount}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex shadow-sm rounded-xl flex-row items-center bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
          <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl mr-4 border border-slate-200 dark:border-slate-700">
            <Image
              src={accountpending}
              alt="Pending response icon"
              className="h-6 w-6 text-slate-700 dark:text-slate-300"
            />
          </div>
          <div className="flex-grow">
            <p className="text-slate-600 dark:text-slate-400 font-medium text-sm">
              Open / In Progress
            </p>
            <p className="text-xl font-bold text-[#1E293B] dark:text-white">
              {pendingResponseCount}
            </p>
          </div>
        </Card>
      </div>

      {/* Messaging Interface */}
      <Card className="overflow-hidden shadow-sm rounded-xl mb-4 p-0 w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
        <div className="flex flex-col h-[560px]">
          {/* Messages Header */}
          <div className="flex justify-between items-center p-3 px-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-[#1E293B] dark:text-slate-200" />
              <span>Messages</span>
            </h2>
            {selectedContact?.ticketId && (
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                #{selectedContact.ticketId}
              </span>
            )}
          </div>

          <div className="flex h-full w-full min-h-0">
            {/* Left Sidebar */}
            <div className="w-1/3 border-r border-slate-200 dark:border-slate-700 flex flex-col h-full min-h-0">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid grid-cols-2 h-auto p-0 w-full bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                  <TabsTrigger
                    value="User"
                    className={`rounded-none py-2.5 cursor-pointer font-medium ${
                      activeTab === "User"
                        ? "text-[#1E293B] dark:text-white border-b-2 border-[#1E293B] dark:border-slate-200 bg-white dark:bg-[#1E293B]"
                        : "text-slate-600 dark:text-slate-400 bg-transparent"
                    }`}
                  >
                    Website Guests
                  </TabsTrigger>
                  <TabsTrigger
                    value="Vendor"
                    className={`rounded-none py-2.5 cursor-pointer font-medium ${
                      activeTab === "Vendor"
                        ? "text-[#1E293B] dark:text-white border-b-2 border-[#1E293B] dark:border-slate-200 bg-white dark:bg-[#1E293B]"
                        : "text-slate-600 dark:text-slate-400 bg-transparent"
                    }`}
                  >
                    Property Hosts
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {loading ? (
                <div className="flex justify-center items-center h-full">
                  <span className="loader2"></span>
                </div>
              ) : error ? (
                <div className="p-6 text-center text-xs text-rose-500">
                  {error}
                </div>
              ) : (
                <ScrollArea className="flex-grow overflow-y-auto pb-12">
                  {contacts.length > 0 ? (
                    contacts.map((contact) => {
                      const isSelected = selectedContact?.id === contact.id;
                      return (
                        <button
                          type="button"
                          key={contact.id}
                          className={`w-full text-left flex items-center p-3 px-4 cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-[#1E293B] dark:bg-slate-700 text-white"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-900 dark:text-slate-100"
                          }`}
                          onClick={() => setSelectedContactId(contact.id)}
                        >
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden mr-3 shrink-0 ${isSelected ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-800 text-[#1E293B] dark:text-slate-200"}`}>
                            <span className="text-sm font-bold">
                              {contact.name?.charAt(0)?.toUpperCase() || "U"}
                            </span>
                          </div>
                          <div className="flex-grow min-w-0">
                            <div className="flex justify-between items-center mb-0.5">
                              <h3 className="font-semibold text-sm truncate">
                                {contact.name}
                              </h3>
                              <span
                                className={`text-[10px] shrink-0 ml-1 ${
                                  isSelected
                                    ? "text-white/80"
                                    : "text-gray-400 dark:text-neutral-500"
                                }`}
                              >
                                {contact.lastMessageTime}
                              </span>
                            </div>
                            <p
                              className={`text-xs truncate ${
                                isSelected
                                  ? "text-white/90"
                                  : "text-gray-500 dark:text-neutral-400"
                              }`}
                            >
                              {contact.subject}: {contact.lastMessage}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="flex flex-col justify-center items-center mt-12 text-gray-500 dark:text-neutral-400 text-sm gap-2">
                      <Clock className="h-5 w-5 opacity-50" />
                      <span>No Conversations Found</span>
                    </div>
                  )}
                </ScrollArea>
              )}
            </div>

            {/* Right Chat Area */}
            <div className="w-2/3 flex flex-col min-h-0">
              <div className="p-3 px-4 border-b border-gray-200 dark:border-neutral-800 flex items-center justify-between">
                <div className="flex items-center min-w-0">
                  <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center overflow-hidden mr-3 shrink-0">
                    <span className="text-sm font-bold text-[#1E293B] dark:text-slate-200">
                      {selectedContact?.name?.charAt(0)?.toUpperCase() || "U"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-gray-900 dark:text-neutral-100 truncate">
                      {selectedContact ? selectedContact.name : "Select a conversation"}
                    </h3>
                    {(selectedContact?.email || selectedContact?.phone) && (
                      <p className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                        {[selectedContact?.email, selectedContact?.phone]
                          .filter(Boolean)
                          .join(" | ")}
                      </p>
                    )}
                  </div>
                </div>
                {selectedContact?.subject && (
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[40%]">
                    {selectedContact.subject}
                  </span>
                )}
              </div>

              <ScrollArea
                ref={scrollRef}
                className="flex-grow p-4 overflow-y-auto h-96"
              >
                {selectedContact ? (
                  selectedContact.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`p-3 rounded-2xl max-w-[65%] my-1.5 shadow-sm text-sm ${
                        message.sender === "agent"
                          ? "bg-[#1E293B] dark:bg-slate-700 text-white self-end ml-auto rounded-tr-none"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 self-start rounded-tl-none border border-slate-200/50 dark:border-slate-700/50"
                      }`}
                    >
                      <p className="text-[10px] font-semibold opacity-80 mb-0.5">
                        {message.senderName}
                      </p>
                      <p className="leading-relaxed whitespace-pre-wrap break-words">
                        {message.content}
                      </p>
                      <span
                        className={`text-[10px] block mt-1 text-right ${
                          message.sender === "agent"
                            ? "text-white/75"
                            : "text-gray-400 dark:text-neutral-500"
                        }`}
                      >
                        {message.timestamp}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400">
                    Choose a ticket thread from the left to view or reply.
                  </div>
                )}
              </ScrollArea>

              {sendError && (
                <div className="px-4 py-1.5 text-xs text-rose-500 bg-rose-50 dark:bg-rose-950/30 border-t border-rose-200 dark:border-rose-900/40">
                  {sendError}
                </div>
              )}

              <div className="p-3 border-t border-gray-200 dark:border-neutral-800 flex items-center bg-white dark:bg-[#1E293B]">
                <Input
                  aria-label="Reply message"
                  placeholder={
                    selectedContact
                      ? "Write a reply..."
                      : "Select a conversation first"
                  }
                  disabled={!selectedContact || sending}
                  value={newMessage}
                  onChange={(e) => {
                    setNewMessage(e.target.value);
                    if (sendError) setSendError("");
                  }}
                  className="flex-grow bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent?.isComposing) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                />
                <Button
                  type="button"
                  disabled={!selectedContact || !newMessage.trim() || sending}
                  className="ml-2 bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155] dark:hover:bg-slate-600 text-white shadow-sm shadow-slate-900/15 transition-colors cursor-pointer disabled:opacity-50"
                  onClick={handleSendMessage}
                  aria-label="Send reply"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </ScrollArea>
  );
}
