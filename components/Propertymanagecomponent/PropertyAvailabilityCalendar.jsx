"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { buildWhatsAppInboxHref } from "@/lib/whatsappLink";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DualDatePicker } from "./DualDatePicker";
import { useIndianHolidays } from "@/hooks/useIndianHolidays";
import {
  CheckPropertyDateRangeAvailability,
  GetPropertyCalendarBookings,
  GetPropertyUnitDayDetails,
} from "@/lib/API/Booking/Booking";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const displayDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
});

const weekdayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  weekday: "short",
});

const pad2 = (num) => String(num).padStart(2, "0");

const parseDateKeyParts = (dateKey) => {
  if (!dateKey || typeof dateKey !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
};

const formatDateKey = (year, month, day) =>
  `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;

const getTodayIstKey = () => istDateFormatter.format(new Date());

const addDaysToKey = (dateKey, deltaDays) => {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return formatDateKey(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
};

const toIstDateKey = (value) => {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return istDateFormatter.format(date);
};

const diffDaysKeys = (startKey, endKey) => {
  const startParts = parseDateKeyParts(startKey);
  const endParts = parseDateKeyParts(endKey);
  if (!startParts || !endParts) return 0;
  const startMs = Date.UTC(startParts.year, startParts.month - 1, startParts.day);
  const endMs = Date.UTC(endParts.year, endParts.month - 1, endParts.day);
  return Math.round((endMs - startMs) / 86400000);
};

const formatDisplayDate = (dateKey) => {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey || "—";
  return displayDateFormatter.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)));
};

const formatShortDate = (dateKey) => {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey || "—";
  return shortDateFormatter.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)));
};

const formatWeekday = (dateKey) => {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return "";
  return weekdayFormatter.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)));
};

const normalizePhoneForWhatsApp = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11) return digits;
  return "";
};

const getNextWeekendRange = (todayKey) => {
  const parts = parseDateKeyParts(todayKey);
  if (!parts) return { start: todayKey, end: addDaysToKey(todayKey, 1) };
  const dayOfWeek = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  // Upcoming Saturday (6) -> Sunday (7)
  const daysUntilSaturday = dayOfWeek === 6 ? 0 : (6 - dayOfWeek + 7) % 7;
  const sat = addDaysToKey(todayKey, daysUntilSaturday);
  const sun = addDaysToKey(sat, 1);
  return { start: sat, end: sun };
};

const classifyBooking = (rawBooking = {}) => {
  const statusLower = String(rawBooking.status || "").toLowerCase();
  const modeLower = String(rawBooking.bookingMode || rawBooking.source || "").toLowerCase();
  const isBlocked = Boolean(
    rawBooking.isBlocked ||
      rawBooking.isOwnerBlocked ||
      modeLower === "blocked" ||
      String(rawBooking.type || "").toLowerCase() === "blocked" ||
      statusLower === "blocked"
  );
  const isOffline =
    !isBlocked && Boolean(rawBooking.isOffline || modeLower === "offline");

  const checkInKey = toIstDateKey(
    rawBooking.checkIn || rawBooking.startDate || rawBooking.date
  );
  const checkOutKey = toIstDateKey(
    rawBooking.checkOut || rawBooking.endDate || rawBooking.checkIn || rawBooking.date
  );

  const guestName =
    rawBooking.guestName ||
    [rawBooking.customerDetails?.firstName, rawBooking.customerDetails?.lastName]
      .filter(Boolean)
      .join(" ") ||
    (isBlocked ? "Host Blocked Date" : isOffline ? "Offline Guest" : "Guest");

  const guestPhone =
    rawBooking.guestPhone || rawBooking.customerDetails?.mobile || "";

  return {
    ...rawBooking,
    id:
      rawBooking._id ||
      rawBooking.bookingId ||
      `${modeLower || "bk"}-${checkInKey}-${checkOutKey}-${guestName}`,
    kind: isBlocked ? "blocked" : isOffline ? "offline" : "online",
    isBlocked,
    isOffline,
    checkInKey,
    checkOutKey: checkOutKey || checkInKey,
    guestName,
    guestPhone,
  };
};

const bookingCoversNight = (booking, dayKey) => {
  if (!booking.checkInKey || !dayKey) return false;
  if (!booking.checkOutKey || booking.checkOutKey <= booking.checkInKey) {
    return dayKey === booking.checkInKey;
  }
  return dayKey >= booking.checkInKey && dayKey < booking.checkOutKey;
};

const bookingChecksOutOn = (booking, dayKey) =>
  Boolean(
    booking.checkInKey &&
      booking.checkOutKey &&
      booking.checkOutKey > booking.checkInKey &&
      dayKey === booking.checkOutKey
  );

const rangesOverlap = (booking, startKey, endKey) => {
  if (!booking.checkInKey || !startKey || !endKey) return false;
  const effEnd =
    booking.checkOutKey && booking.checkOutKey > booking.checkInKey
      ? booking.checkOutKey
      : addDaysToKey(booking.checkInKey, 1);
  return booking.checkInKey < endKey && effEnd > startKey;
};

const formatRupees = (val) => {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return "—";
  return `₹${num.toLocaleString("en-IN")}`;
};

const getModeBadgeMeta = (kind) => {
  if (kind === "blocked") {
    return {
      label: "Host Blocked",
      pillClass:
        "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30",
    };
  }
  if (kind === "offline") {
    return {
      label: "Offline Booking",
      pillClass:
        "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    };
  }
  return {
    label: "Online Booking",
    pillClass:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  };
};

export default function PropertyAvailabilityCalendar({
  propertyId,
  propertyType = "villa",
  propertyData,
}) {
  const todayKey = useMemo(() => getTodayIstKey(), []);
  const todayParts = useMemo(() => parseDateKeyParts(todayKey), [todayKey]);

  const [visibleMonth, setVisibleMonth] = useState(() => ({
    year: todayParts?.year || 2026,
    month: todayParts?.month || 1,
  }));
  const [selectedDay, setSelectedDay] = useState(todayKey);

  // Quick call-desk date range checker state
  const [checkIn, setCheckIn] = useState(todayKey);
  const [checkOut, setCheckOut] = useState(() => addDaysToKey(todayKey, 1));
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const [focusedDateSide, setFocusedDateSide] = useState("checkin");
  const [rangeChecking, setRangeChecking] = useState(false);
  const [rangeResult, setRangeResult] = useState(null);

  const holidayYears = useMemo(
    () => [visibleMonth.year, todayParts?.year || 2026],
    [visibleMonth.year, todayParts?.year]
  );
  const { getHolidayName, isLongWeekend } = useIndianHolidays(holidayYears);

  // Cached monthly calendar data keyed by "YYYY-MM"
  const [monthCache, setMonthCache] = useState({});
  const [dayDetailsCache, setDayDetailsCache] = useState({});

  const normalizedType = useMemo(() => {
    const lower = String(propertyType || "").trim().toLowerCase();
    if (lower.startsWith("camp")) return "camping";
    if (lower.startsWith("cott")) return "cottage";
    if (lower.startsWith("hot")) return "hotel";
    return "villa";
  }, [propertyType]);

  const isMultiUnit = normalizedType !== "villa";

  const monthKey = `${visibleMonth.year}-${pad2(visibleMonth.month)}`;
  const monthEntry = monthCache[monthKey];
  const isMonthLoading = !monthEntry;
  const monthBookings = useMemo(() => {
    const raw = Array.isArray(monthEntry?.bookings) ? monthEntry.bookings : [];
    return raw.map(classifyBooking);
  }, [monthEntry]);

  const fetchMonthData = useCallback(
    async (year, month, { force = false } = {}) => {
      if (!propertyId) return null;
      const key = `${year}-${pad2(month)}`;
      if (!force && monthCache[key]?.bookings) {
        return monthCache[key];
      }
      const res = await GetPropertyCalendarBookings({ propertyId, year, month });
      const list = Array.isArray(res?.calendarBookings) ? res.calendarBookings : [];
      const payload = {
        bookings: list,
        totalOnline: Number(res?.totalOnlineBookings || 0),
        totalOffline: Number(res?.totalOfflineBookings || 0),
        totalBookings: Number(res?.totalBookings || list.length),
        error: res?.success === false ? res?.message || "Failed to load calendar" : null,
      };
      setMonthCache((prev) => ({ ...prev, [key]: payload }));
      return payload;
    },
    [propertyId, monthCache]
  );

  // Fetch active month automatically if not cached yet
  useEffect(() => {
    if (!propertyId) return;
    if (monthCache[monthKey]) return;

    let active = true;
    GetPropertyCalendarBookings({
      propertyId,
      year: visibleMonth.year,
      month: visibleMonth.month,
    }).then((res) => {
      if (!active) return;
      const list = Array.isArray(res?.calendarBookings) ? res.calendarBookings : [];
      setMonthCache((prev) => ({
        ...prev,
        [monthKey]: {
          bookings: list,
          totalOnline: Number(res?.totalOnlineBookings || 0),
          totalOffline: Number(res?.totalOfflineBookings || 0),
          totalBookings: Number(res?.totalBookings || list.length),
          error: res?.success === false ? res?.message || "Failed to load calendar" : null,
        },
      }));
    });

    return () => {
      active = false;
    };
  }, [propertyId, visibleMonth.year, visibleMonth.month, monthKey, monthCache]);

  // Fetch per-unit day inventory for Camping / Cottage / Hotel on selected day
  useEffect(() => {
    if (!propertyId || !isMultiUnit || !selectedDay) return;
    if (dayDetailsCache[selectedDay]) return;

    let active = true;
    GetPropertyUnitDayDetails({
      propertyType: normalizedType,
      propertyId,
      date: selectedDay,
    }).then((res) => {
      if (!active) return;
      setDayDetailsCache((prev) => ({
        ...prev,
        [selectedDay]: {
          units: Array.isArray(res?.data?.units) ? res.data.units : [],
          unitLabel: res?.data?.unitLabel || "Unit",
          bookings: Array.isArray(res?.data?.bookings) ? res.data.bookings : [],
          error: res?.success === false ? res?.message || null : null,
        },
      }));
    });

    return () => {
      active = false;
    };
  }, [propertyId, isMultiUnit, normalizedType, selectedDay, dayDetailsCache]);

  // Also check availability automatically or via button click
  const runRangeCheck = useCallback(
    async (startDate = checkIn, endDate = checkOut) => {
      if (!propertyId || !startDate || !endDate) return;
      if (endDate <= startDate) {
        setRangeResult({
          available: false,
          status: "invalid",
          message: "Check-out date must be at least 1 day after check-in date.",
          checkIn: startDate,
          checkOut: endDate,
          conflicts: [],
          unitEntries: [],
        });
        return;
      }

      setRangeChecking(true);

      // Load month calendar(s) spanning [startDate, endDate) so guest conflicts are accurate across month boundaries
      const startParts = parseDateKeyParts(startDate);
      const endParts = parseDateKeyParts(addDaysToKey(endDate, -1));
      const monthPromises = [];
      if (startParts) {
        monthPromises.push(fetchMonthData(startParts.year, startParts.month));
      }
      if (
        endParts &&
        (endParts.year !== startParts?.year || endParts.month !== startParts?.month)
      ) {
        monthPromises.push(fetchMonthData(endParts.year, endParts.month));
      }

      const [apiRes, ...loadedMonths] = await Promise.all([
        CheckPropertyDateRangeAvailability({
          propertyType: normalizedType,
          propertyId,
          checkIn: startDate,
          checkOut: endDate,
        }),
        ...monthPromises,
      ]);

      const seenIds = new Set();
      const mergedBookings = [];
      loadedMonths.forEach((m) => {
        (m?.bookings || []).forEach((b) => {
          const parsed = classifyBooking(b);
          if (!seenIds.has(parsed.id) && rangesOverlap(parsed, startDate, endDate)) {
            seenIds.add(parsed.id);
            mergedBookings.push(parsed);
          }
        });
      });

      setRangeResult({
        ...apiRes,
        checkIn: startDate,
        checkOut: endDate,
        nights: diffDaysKeys(startDate, endDate),
        conflicts: mergedBookings,
      });
      setRangeChecking(false);
    },
    [propertyId, checkIn, checkOut, normalizedType, fetchMonthData]
  );

  // Build calendar cells for visibleMonth
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(
      Date.UTC(visibleMonth.year, visibleMonth.month - 1, 1)
    ).getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(visibleMonth.year, visibleMonth.month, 0)
    ).getUTCDate();

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = formatDateKey(visibleMonth.year, visibleMonth.month, day);
      const occupying = monthBookings.filter((bk) => bookingCoversNight(bk, dateKey));
      const checkouts = monthBookings.filter((bk) => bookingChecksOutOn(bk, dateKey));

      const onlineCount = occupying.filter((b) => b.kind === "online").length;
      const offlineCount = occupying.filter((b) => b.kind === "offline").length;
      const blockedCount = occupying.filter((b) => b.kind === "blocked").length;

      const inSelectedRange =
        Boolean(checkIn && checkOut && checkOut > checkIn) &&
        dateKey >= checkIn &&
        dateKey < checkOut;

      cells.push({
        empty: false,
        key: dateKey,
        day,
        dateKey,
        occupying,
        checkouts,
        onlineCount,
        offlineCount,
        blockedCount,
        hasBookings: occupying.length > 0,
        isToday: dateKey === todayKey,
        isPast: dateKey < todayKey,
        isSelected: dateKey === selectedDay,
        inSelectedRange,
      });
    }
    return cells;
  }, [visibleMonth.year, visibleMonth.month, monthBookings, todayKey, selectedDay, checkIn, checkOut]);

  const monthStats = useMemo(() => {
    let bookedDays = 0;
    let blockedDays = 0;
    let totalDays = 0;
    calendarCells.forEach((c) => {
      if (c.empty) return;
      totalDays += 1;
      if (c.blockedCount > 0) blockedDays += 1;
      else if (c.onlineCount > 0 || c.offlineCount > 0) bookedDays += 1;
    });
    return {
      totalDays,
      bookedDays,
      blockedDays,
      freeDays: Math.max(0, totalDays - bookedDays - blockedDays),
      onlineBookings: monthBookings.filter((b) => b.kind === "online").length,
      offlineBookings: monthBookings.filter((b) => b.kind === "offline").length,
    };
  }, [calendarCells, monthBookings]);

  const selectedDayDetails = useMemo(() => {
    const occupying = monthBookings.filter((bk) => bookingCoversNight(bk, selectedDay));
    const checkouts = monthBookings.filter((bk) => bookingChecksOutOn(bk, selectedDay));
    const dayApi = dayDetailsCache[selectedDay];

    // Fallback inventory list from propertyData when API returns empty array
    let fallbackUnits = [];
    if (isMultiUnit && (!dayApi?.units || dayApi.units.length === 0)) {
      const sourceArr =
        normalizedType === "camping"
          ? propertyData?.tents
          : normalizedType === "cottage"
          ? propertyData?.cottages
          : propertyData?.rooms;
      if (Array.isArray(sourceArr)) {
        fallbackUnits = sourceArr.map((u) => ({
          typeName: u?.tentType || u?.cottageType || u?.roomType || "Unit",
          total: Number(u?.totalTents || u?.totalcottage || u?.totalRooms || 1),
          booked: null,
          available: null,
          price: {
            weekday: u?.pricing?.weekdayPrice || 0,
            weekend: u?.pricing?.weekendPrice || 0,
          },
        }));
      }
    }

    return {
      occupying,
      checkouts,
      units: dayApi?.units?.length ? dayApi.units : fallbackUnits,
      unitBookings: dayApi?.bookings || [],
      isUnitsLoading: isMultiUnit && !dayApi,
    };
  }, [monthBookings, selectedDay, dayDetailsCache, isMultiUnit, normalizedType, propertyData]);

  const handlePrevMonth = () => {
    setVisibleMonth((prev) =>
      prev.month === 1
        ? { year: prev.year - 1, month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setVisibleMonth((prev) =>
      prev.month === 12
        ? { year: prev.year + 1, month: 1 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleJumpToday = () => {
    if (todayParts) {
      setVisibleMonth({ year: todayParts.year, month: todayParts.month });
    }
    setSelectedDay(todayKey);
  };

  const handleRefresh = () => {
    setMonthCache((prev) => {
      const next = { ...prev };
      delete next[monthKey];
      return next;
    });
    if (isMultiUnit && selectedDay) {
      setDayDetailsCache((prev) => {
        const next = { ...prev };
        delete next[selectedDay];
        return next;
      });
    }
  };

  const applyPresetRange = (start, end) => {
    setCheckIn(start);
    setCheckOut(end);
    setSelectedDay(start);
    const p = parseDateKeyParts(start);
    if (p) setVisibleMonth({ year: p.year, month: p.month });
    runRangeCheck(start, end);
  };

  const handleUseSelectedAsCheckIn = () => {
    const start = selectedDay < todayKey ? todayKey : selectedDay;
    const end = addDaysToKey(start, 1);
    applyPresetRange(start, end);
  };

  const pickerDateSets = useMemo(() => {
    const bookedSet = new Set();
    const blockedSet = new Set();
    calendarCells.forEach((c) => {
      if (c.empty) return;
      if (c.blockedCount > 0) blockedSet.add(c.dateKey);
      else if (c.onlineCount > 0 || c.offlineCount > 0) bookedSet.add(c.dateKey);
    });
    return { bookedSet, blockedSet };
  }, [calendarCells]);

  const nightsSelected =
    checkIn && checkOut && checkOut > checkIn
      ? diffDaysKeys(checkIn, checkOut)
      : 0;
  const checkInHolidayName = checkIn ? getHolidayName(checkIn) : null;
  const checkOutHolidayName = checkOut ? getHolidayName(checkOut) : null;
  const selectedDayHolidayName = getHolidayName(selectedDay);
  const selectedDayIsLongWeekend = isLongWeekend(selectedDay);

  return (
    <section
      id="availability-calendar"
      aria-labelledby="availability-calendar-heading"
      className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4 scroll-mt-20"
    >
      {/* Header + Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
            <CalendarCheck2 className="w-4 h-4" />
          </div>
          <div>
            <h2
              id="availability-calendar-heading"
              className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight"
            >
              Availability Calendar & Call-Desk Checker
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Live online, offline & host-blocked dates ({MONTH_NAMES[visibleMonth.month - 1]}{" "}
              {visibleMonth.year} · IST)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 tabular-nums">
            {monthStats.freeDays} Free Days
          </span>
          <span className="px-2 py-1 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 tabular-nums">
            {monthStats.onlineBookings} Online
          </span>
          <span className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 tabular-nums">
            {monthStats.offlineBookings} Offline
          </span>
          {monthStats.blockedDays > 0 && (
            <span className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 tabular-nums">
              {monthStats.blockedDays} Blocked
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            title="Refresh live bookings"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <RefreshCw className={`w-3 h-3 ${isMonthLoading ? "animate-spin" : ""}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Call-Desk Date Range Inquiry Checker */}
      <div className="rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Quick Phone Inquiry Date Check</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPresetRange(todayKey, addDaysToKey(todayKey, 1))}
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
            >
              Tonight
            </button>
            <button
              type="button"
              onClick={() =>
                applyPresetRange(addDaysToKey(todayKey, 1), addDaysToKey(todayKey, 2))
              }
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => {
                const wk = getNextWeekendRange(todayKey);
                applyPresetRange(wk.start, wk.end);
              }}
              className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500 transition-colors"
            >
              Sat–Sun
            </button>
          </div>
        </div>

        <Popover open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-4">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Check-In Date
              </span>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedDateSide("checkin");
                    setDatePopoverOpen(true);
                  }}
                  className={`w-full h-10 px-3 rounded-xl border bg-white dark:bg-[#1E293B] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                    datePopoverOpen && focusedDateSide === "checkin"
                      ? "border-slate-900 dark:border-slate-200 ring-1 ring-slate-900/20 dark:ring-slate-200/30"
                      : "border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                      {checkIn ? formatDisplayDate(checkIn) : "Select check-in"}
                    </span>
                    {checkInHolidayName && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 truncate max-w-[95px]">
                        {checkInHolidayName}
                      </span>
                    )}
                  </div>
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                </button>
              </PopoverTrigger>
            </div>

            <div className="sm:col-span-4">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Check-Out Date ({nightsSelected} night{nightsSelected === 1 ? "" : "s"})
              </span>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  onClick={() => {
                    setFocusedDateSide("checkout");
                    setDatePopoverOpen(true);
                  }}
                  className={`w-full h-10 px-3 rounded-xl border bg-white dark:bg-[#1E293B] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                    datePopoverOpen && focusedDateSide === "checkout"
                      ? "border-slate-900 dark:border-slate-200 ring-1 ring-slate-900/20 dark:ring-slate-200/30"
                      : "border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500"
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                      {checkOut ? formatDisplayDate(checkOut) : "Select check-out"}
                    </span>
                    {checkOutHolidayName && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 truncate max-w-[95px]">
                        {checkOutHolidayName}
                      </span>
                    )}
                  </div>
                  <CalendarIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                </button>
              </PopoverTrigger>
            </div>

            <div className="sm:col-span-4">
              <button
                type="button"
                disabled={rangeChecking || !checkIn || !checkOut}
                onClick={() => runRangeCheck(checkIn, checkOut)}
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#334155] dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
              >
                {rangeChecking ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Checking…
                  </>
                ) : (
                  <>
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                    Check Availability
                  </>
                )}
              </button>
            </div>
          </div>

          <PopoverContent
            align="start"
            sideOffset={8}
            className="w-auto p-0 border-0 bg-transparent shadow-none"
          >
            <DualDatePicker
              checkinDate={checkIn}
              checkoutDate={checkOut}
              focusedSide={focusedDateSide}
              setFocusedSide={setFocusedDateSide}
              minDate={todayKey}
              bookedDateSet={pickerDateSets.bookedSet}
              blockedDateSet={pickerDateSets.blockedSet}
              onCheckinSelect={(val) => {
                setCheckIn(val);
                if (val) {
                  setSelectedDay(val);
                  const p = parseDateKeyParts(val);
                  if (p) setVisibleMonth({ year: p.year, month: p.month });
                }
              }}
              onCheckoutSelect={(val) => {
                setCheckOut(val);
              }}
              onComplete={(start, end) => {
                setDatePopoverOpen(false);
                if (start && end) {
                  applyPresetRange(start, end);
                }
              }}
              onClose={() => {
                setDatePopoverOpen(false);
                if (checkIn && checkOut && checkOut > checkIn) {
                  applyPresetRange(checkIn, checkOut);
                }
              }}
            />
          </PopoverContent>
        </Popover>

        {/* Range Check Verdict */}
        {rangeResult && (
          <div
            className={`rounded-xl border p-3 text-xs space-y-2 ${
              rangeResult.status === "available"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                : rangeResult.status === "partial"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                {rangeResult.status === "available" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : rangeResult.status === "partial" ? (
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                ) : (
                  <CalendarX2 className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
                <span>
                  {formatDisplayDate(rangeResult.checkIn)} →{" "}
                  {formatDisplayDate(rangeResult.checkOut)} ({rangeResult.nights || nightsSelected}{" "}
                  night{(rangeResult.nights || nightsSelected) === 1 ? "" : "s"}):{" "}
                  {rangeResult.status === "available"
                    ? "Available"
                    : rangeResult.status === "partial"
                    ? "Partially Available"
                    : "Not Available"}
                </span>
              </div>
              <span className="text-[11px] font-medium opacity-90">{rangeResult.message}</span>
            </div>

            {rangeResult.unitEntries?.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                {rangeResult.unitEntries.map((unit) => (
                  <div
                    key={unit.typeName}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-[#1E293B]/90 border border-slate-200/70 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                  >
                    <span className="text-[11px] font-semibold truncate">{unit.typeName}</span>
                    <span
                      className={`text-[11px] font-bold tabular-nums shrink-0 ml-2 ${
                        unit.available > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {unit.available} left
                    </span>
                  </div>
                ))}
              </div>
            )}

            {rangeResult.conflicts?.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  Existing Bookings / Blocks Overlapping Selected Dates ({rangeResult.conflicts.length}):
                </p>
                <div className="space-y-1">
                  {rangeResult.conflicts.map((bk) => {
                    const meta = getModeBadgeMeta(bk.kind);
                    return (
                      <div
                        key={bk.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${meta.pillClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="font-semibold truncate">{bk.guestName}</span>
                          {bk.guestPhone && (
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {bk.guestPhone}
                            </span>
                          )}
                        </div>
                        <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatShortDate(bk.checkInKey)} → {formatShortDate(bk.checkOutKey)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Calendar Grid + Selected Day Details */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Calendar Grid */}
        <div className="xl:col-span-7 space-y-2.5">
          {/* Month Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 px-2 min-w-[130px] text-center">
                {MONTH_NAMES[visibleMonth.month - 1]} {visibleMonth.year}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleJumpToday}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Today
            </button>
          </div>

          {monthEntry?.error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
              {monthEntry.error}
            </div>
          )}

          {/* Weekday Header */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_LABELS.map((wd) => (
              <div
                key={wd}
                className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              if (cell.empty) {
                return <div key={cell.key} className="h-14 sm:h-16 rounded-xl bg-transparent" />;
              }

              const hasBlocked = cell.blockedCount > 0;
              const hasOffline = cell.offlineCount > 0;
              const hasOnline = cell.onlineCount > 0;
              const holidayName = getHolidayName(cell.dateKey);
              const isLw = isLongWeekend(cell.dateKey);

              let cellSurface =
                "bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600";

              if (hasBlocked) {
                cellSurface =
                  "bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200 hover:border-rose-400";
              } else if (hasOffline && hasOnline) {
                cellSurface =
                  "bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200 hover:border-amber-400";
              } else if (hasOffline) {
                cellSurface =
                  "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200 hover:border-amber-400";
              } else if (hasOnline) {
                cellSurface =
                  "bg-sky-500/10 border-sky-500/30 text-sky-900 dark:text-sky-200 hover:border-sky-400";
              } else if (holidayName) {
                cellSurface =
                  "bg-slate-100/90 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100 hover:border-slate-400";
              }

              const rangeHighlight = cell.inSelectedRange
                ? "bg-slate-200/70 dark:bg-slate-700/60"
                : "";

              const selectedHighlight = cell.isSelected
                ? "ring-2 ring-slate-900 dark:ring-white ring-offset-1 dark:ring-offset-[#1E293B]"
                : "";

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateKey)}
                  title={
                    holidayName
                      ? `${holidayName} (Gazetted Holiday)`
                      : isLw
                      ? "Long Weekend"
                      : undefined
                  }
                  aria-label={`${formatDisplayDate(cell.dateKey)}${
                    holidayName ? `, ${holidayName}` : ""
                  }: ${
                    hasBlocked
                      ? "Host blocked"
                      : cell.hasBookings
                      ? `${cell.onlineCount} online, ${cell.offlineCount} offline bookings`
                      : "Available"
                  }`}
                  className={`h-14 sm:h-16 rounded-xl border p-1.5 flex flex-col justify-between text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${cellSurface} ${rangeHighlight} ${selectedHighlight} ${
                    cell.isPast && !cell.hasBookings ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="text-xs font-bold tabular-nums">{cell.day}</span>
                    <div className="flex items-center gap-1">
                      {holidayName && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#1E293B] dark:bg-sky-400 shrink-0"
                          title={holidayName}
                        />
                      )}
                      {!holidayName && isLw && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                          title="Long Weekend"
                        />
                      )}
                      {cell.isToday && (
                        <span className="text-[9px] font-bold px-1 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                          IST
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Status indicators */}
                  <div className="flex flex-wrap items-center gap-0.5 w-full">
                    {hasBlocked && (
                      <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-rose-500/20 text-rose-700 dark:text-rose-200 truncate">
                        BLK
                      </span>
                    )}
                    {hasOnline && (
                      <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-sky-500/20 text-sky-700 dark:text-sky-200 tabular-nums">
                        {isMultiUnit ? `${cell.onlineCount} ON` : "ON"}
                      </span>
                    )}
                    {hasOffline && (
                      <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200 tabular-nums">
                        {isMultiUnit ? `${cell.offlineCount} OFF` : "OFF"}
                      </span>
                    )}
                    {!cell.hasBookings && cell.checkouts.length > 0 && (
                      <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        Out
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500/40 border border-sky-500" />
              Online Booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/40 border border-amber-500" />
              Offline Booking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/40 border border-rose-500" />
              Host Blocked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#1E293B] dark:bg-sky-400" />
              Gazetted Holiday
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Long Weekend
            </span>
          </div>
        </div>

        {/* Selected Day Inspector */}
        <div className="xl:col-span-5 rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {formatDisplayDate(selectedDay)} ({formatWeekday(selectedDay)})
                </span>
              </div>
              {(selectedDayHolidayName || selectedDayIsLongWeekend) && (
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {selectedDayHolidayName && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 text-[10px] font-bold">
                      <Tag className="w-2.5 h-2.5" />
                      {selectedDayHolidayName} (Holiday)
                    </span>
                  )}
                  {selectedDayIsLongWeekend && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-bold">
                      <Sparkles className="w-2.5 h-2.5" />
                      Long Weekend
                    </span>
                  )}
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {selectedDayDetails.occupying.length === 0
                  ? "No active stay or block on this night"
                  : `${selectedDayDetails.occupying.length} active reservation${
                      selectedDayDetails.occupying.length === 1 ? "" : "s"
                    } / block`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseSelectedAsCheckIn}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Check From This Date
            </button>
          </div>

          {/* Multi-Unit Day Inventory Breakdown */}
          {isMultiUnit && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Layers className="w-3 h-3" />
                  Unit Availability ({normalizedType})
                </span>
                {selectedDayDetails.isUnitsLoading && (
                  <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                )}
              </div>

              {selectedDayDetails.units.length > 0 ? (
                <div className="space-y-1.5">
                  {selectedDayDetails.units.map((u, idx) => (
                    <div
                      key={`${u.typeName}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {u.typeName}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Weekday {formatRupees(u.price?.weekday)} · Weekend{" "}
                          {formatRupees(u.price?.weekend)}
                        </p>
                      </div>
                      {u.available !== null ? (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                            u.available > 0
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {u.available} / {u.total} free
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                          {u.total} total
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  No unit types configured on this listing.
                </p>
              )}
            </div>
          )}

          {/* Morning Check-Outs Note */}
          {selectedDayDetails.checkouts.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] px-2.5 py-2 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                <strong>{selectedDayDetails.checkouts.length}</strong> morning check-out
                {selectedDayDetails.checkouts.length === 1 ? "" : "s"} by 11:30 AM (available for
                2:00 PM check-in unless another booking overlaps).
              </span>
            </div>
          )}

          {/* Occupying Bookings / Blocks List */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {selectedDayDetails.occupying.length > 0 ? (
              selectedDayDetails.occupying.map((bk) => {
                const meta = getModeBadgeMeta(bk.kind);
                const waDigits = normalizePhoneForWhatsApp(bk.guestPhone);
                return (
                  <div
                    key={bk.id}
                    className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${meta.pillClass}`}
                      >
                        {bk.kind === "blocked" ? (
                          <ShieldAlert className="w-2.5 h-2.5" />
                        ) : (
                          <UserCheck className="w-2.5 h-2.5" />
                        )}
                        {meta.label}
                      </span>
                      {bk.status && (
                        <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          {bk.status}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {bk.guestName}
                      </p>
                      {Number(bk.totalAmount) > 0 && (
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                          {formatRupees(bk.totalAmount)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">
                        {formatShortDate(bk.checkInKey)} → {formatShortDate(bk.checkOutKey)}
                      </span>
                      {bk.guests && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3 h-3" />
                          {Number(bk.guests?.adults || 1) + Number(bk.guests?.children || 0)} guests
                        </span>
                      )}
                    </div>

                    {bk.guestPhone && (
                      <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                        <a
                          href={`tel:${bk.guestPhone}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3" />
                          {bk.guestPhone}
                        </a>
                        {waDigits && (
                          <Link
                            href={
                              buildWhatsAppInboxHref({
                                phone: waDigits,
                                name: bk.guestName || "",
                              }) || "/whatsapp"
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline ml-auto"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp Inbox
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl bg-white dark:bg-[#1E293B] border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Property Free on {formatShortDate(selectedDay)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  No online bookings, offline bookings, or host blocks recorded for this date.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
