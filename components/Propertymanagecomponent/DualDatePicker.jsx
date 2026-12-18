"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Sparkles, Tag } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useIndianHolidays } from "@/hooks/useIndianHolidays";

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

const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const shortMonthDayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

const pad2 = (num) => String(num).padStart(2, "0");

const parseKey = (key) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key || "").trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
};

const toDateKey = (year, month, day) =>
  `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;

const addDaysKey = (key, delta) => {
  const parts = parseKey(key);
  if (!parts) return key;
  const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + delta));
  return toDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
};

const addMonthsYm = ({ year, month }, deltaMonths) => {
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
};

const diffNights = (startKey, endKey) => {
  const s = parseKey(startKey);
  const e = parseKey(endKey);
  if (!s || !e) return null;
  const msS = Date.UTC(s.year, s.month - 1, s.day);
  const msE = Date.UTC(e.year, e.month - 1, e.day);
  const diff = Math.round((msE - msS) / 86400000);
  return diff > 0 ? diff : null;
};

const formatShortMonthDay = (key) => {
  const p = parseKey(key);
  if (!p) return "Select date";
  return shortMonthDayFormatter.format(new Date(Date.UTC(p.year, p.month - 1, p.day)));
};

export function DualDatePicker({
  checkinDate,
  checkoutDate,
  onCheckinSelect,
  onCheckoutSelect,
  onComplete,
  minDate,
  onClose,
  focusedSide,
  setFocusedSide,
  bookedDateSet,
  blockedDateSet,
}) {
  const todayKey = useMemo(() => istDateFormatter.format(new Date()), []);
  const minBoundaryKey = minDate || todayKey;

  const initialParts = useMemo(
    () => parseKey(checkinDate) || parseKey(todayKey) || { year: 2026, month: 12, day: 1 },
    [checkinDate, todayKey]
  );

  const [leftYm, setLeftYm] = useState(() => ({
    year: initialParts.year,
    month: initialParts.month,
  }));
  const rightYm = useMemo(() => addMonthsYm(leftYm, 1), [leftYm]);

  const holidayYears = useMemo(
    () => [leftYm.year, rightYm.year],
    [leftYm.year, rightYm.year]
  );

  const {
    allHolidays,
    getNextLongWeekend,
    getHolidayName,
    isLongWeekend,
  } = useIndianHolidays(holidayYears);

  const [hoveredKey, setHoveredKey] = useState(null);
  const [tooltipHoliday, setTooltipHoliday] = useState(null);
  const [internalSide, setInternalSide] = useState(() => {
    if (checkinDate && !checkoutDate) return "checkout";
    return focusedSide || "checkin";
  });

  const currentSide = focusedSide || internalSide;

  const updateSide = (side) => {
    setInternalSide(side);
    if (setFocusedSide) setFocusedSide(side);
  };

  const navigateMonth = (direction) => {
    setLeftYm((prev) => addMonthsYm(prev, direction === "prev" ? -1 : 1));
  };

  const handleDateClick = (cellKey) => {
    // SCENARIO 1: Check-in selected, waiting for Check-out
    if (checkinDate && !checkoutDate) {
      if (cellKey <= checkinDate) {
        onCheckinSelect(cellKey);
        onCheckoutSelect(null);
        updateSide("checkout");
        return;
      }

      onCheckoutSelect(cellKey);
      updateSide("checkin");

      if (onComplete) {
        setTimeout(() => {
          onComplete(checkinDate, cellKey);
        }, 120);
      } else if (onClose) {
        setTimeout(() => {
          onClose();
        }, 200);
      }
      return;
    }

    // SCENARIO 2: Selecting Check-in (fresh selection or replacing full range)
    if (!checkinDate || (checkinDate && checkoutDate) || currentSide === "checkin") {
      onCheckinSelect(cellKey);
      onCheckoutSelect(null);
      updateSide("checkout");
      return;
    }

    // SCENARIO 3: Explicit Checkout side
    if (currentSide === "checkout") {
      if (checkinDate && cellKey <= checkinDate) {
        onCheckinSelect(cellKey);
        onCheckoutSelect(null);
        updateSide("checkout");
        return;
      }

      onCheckoutSelect(cellKey);
      updateSide("checkin");

      if (onComplete) {
        setTimeout(() => {
          onComplete(checkinDate, cellKey);
        }, 120);
      } else if (onClose) {
        setTimeout(() => {
          onClose();
        }, 200);
      }
    }
  };

  const handleSelectWeekend = () => {
    const p = parseKey(todayKey);
    if (!p) return;
    const dow = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
    // Next Friday (5) -> Sunday (+2 days)
    const daysUntilFri = (5 - dow + 7) % 7;
    const friKey = addDaysKey(todayKey, daysUntilFri);
    const sunKey = addDaysKey(friKey, 2);

    onCheckinSelect(friKey);
    onCheckoutSelect(sunKey);
    const fp = parseKey(friKey);
    if (fp) setLeftYm({ year: fp.year, month: fp.month });
    updateSide("checkin");

    if (onComplete) {
      setTimeout(() => onComplete(friKey, sunKey), 120);
    } else if (onClose) {
      setTimeout(() => onClose(), 200);
    }
  };

  const handleSelectHoliday = (holiday) => {
    if (!holiday?.date) return;
    const holKey = holiday.date < minBoundaryKey ? minBoundaryKey : holiday.date;
    onCheckinSelect(holKey);
    onCheckoutSelect(null);

    const hp = parseKey(holKey);
    if (hp) setLeftYm({ year: hp.year, month: hp.month });
    updateSide("checkout");
  };

  const handleSelectUpcomingLongWeekend = () => {
    const lw = getNextLongWeekend();
    if (!lw) return;
    const startKey = lw.startDate < minBoundaryKey ? minBoundaryKey : lw.startDate;
    const endKey = lw.endDate > startKey ? lw.endDate : addDaysKey(startKey, 1);

    onCheckinSelect(startKey);
    onCheckoutSelect(endKey);

    const sp = parseKey(startKey);
    if (sp) setLeftYm({ year: sp.year, month: sp.month });
    updateSide("checkin");

    if (onComplete) {
      setTimeout(() => onComplete(startKey, endKey), 120);
    } else if (onClose) {
      setTimeout(() => onClose(), 200);
    }
  };

  const clearDates = () => {
    onCheckinSelect(null);
    onCheckoutSelect(null);
    setHoveredKey(null);
    updateSide("checkin");
  };

  const nightsCount = useMemo(
    () => diffNights(checkinDate, checkoutDate),
    [checkinDate, checkoutDate]
  );

  const nextLw = getNextLongWeekend();

  const upcomingHolidays = useMemo(() => {
    return (allHolidays || [])
      .filter((h) => h.date >= todayKey)
      .slice(0, 8);
  }, [allHolidays, todayKey]);

  const renderMonth = ({ year, month }) => {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const previewEnd =
      !checkoutDate && checkinDate && hoveredKey && currentSide === "checkout" && hoveredKey > checkinDate
        ? hoveredKey
        : null;

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(<div key={`empty-${i}`} className="h-8 w-full" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellKey = toDateKey(year, month, day);
      const isDisabled = cellKey < minBoundaryKey;
      const isToday = cellKey === todayKey;

      const isStart = Boolean(checkinDate && cellKey === checkinDate);
      const isEnd = Boolean(checkoutDate && cellKey === checkoutDate);

      let isInRange = false;
      if (checkinDate && checkoutDate) {
        isInRange = cellKey > checkinDate && cellKey < checkoutDate;
      } else if (checkinDate && previewEnd) {
        isInRange = cellKey > checkinDate && cellKey < previewEnd;
      }

      const isRangeLeading =
        isStart && Boolean(checkoutDate || previewEnd);
      const isRangeTrailing =
        isEnd || Boolean(previewEnd && cellKey === previewEnd && checkinDate);

      const holidayName = getHolidayName(cellKey);
      const isHolidayDate = Boolean(holidayName);
      const isLwDate = isLongWeekend(cellKey);
      const isBlockedDate = Boolean(blockedDateSet?.has(cellKey));
      const isBookedDate = Boolean(bookedDateSet?.has(cellKey));

      cells.push(
        <div
          key={cellKey}
          className="relative h-8 w-full flex items-center justify-center"
          onMouseEnter={() => {
            if (!isDisabled && checkinDate && !checkoutDate) {
              setHoveredKey(cellKey);
            }
          }}
          onMouseLeave={() => setHoveredKey(null)}
        >
          {/* Continuous Airbnb-Style Range Strip */}
          {(isInRange || isRangeLeading || isRangeTrailing) && (
            <div
              className={`absolute inset-y-0.5 transition-all duration-150 ${
                isInRange
                  ? "inset-x-0 bg-slate-200/80 dark:bg-slate-700/60"
                  : isRangeLeading
                  ? "left-1/2 right-0 bg-slate-200/80 dark:bg-slate-700/60"
                  : isRangeTrailing
                  ? "left-0 right-1/2 bg-slate-200/80 dark:bg-slate-700/60"
                  : ""
              }`}
            />
          )}

          <button
            type="button"
            onClick={() => !isDisabled && handleDateClick(cellKey)}
            disabled={isDisabled}
            onMouseEnter={() => {
              if (isHolidayDate) {
                setTooltipHoliday({
                  name: holidayName,
                  date: formatShortMonthDay(cellKey),
                });
              }
            }}
            onMouseLeave={() => setTooltipHoliday(null)}
            title={
              holidayName
                ? `${holidayName}${isBookedDate ? " · Has Bookings" : ""}`
                : isBlockedDate
                ? "Host Blocked"
                : isBookedDate
                ? "Has Bookings"
                : undefined
            }
            className={`relative z-10 w-7 h-7 sm:w-[30px] sm:h-[30px] rounded-full flex flex-col items-center justify-center transition-all duration-150 tabular-nums cursor-pointer ${
              isDisabled
                ? "text-slate-300 dark:text-slate-600 cursor-not-allowed line-through text-xs"
                : isStart || isEnd
                ? "bg-[#1E293B] text-white dark:bg-slate-100 dark:text-slate-900 font-bold shadow-sm scale-105"
                : isInRange
                ? "text-slate-900 dark:text-slate-100 font-semibold hover:bg-slate-300/70 dark:hover:bg-slate-600/80"
                : isHolidayDate
                ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold border border-slate-300 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700"
                : isToday
                ? "border-2 border-slate-900 dark:border-slate-200 text-slate-900 dark:text-white font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                : "text-slate-800 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <span className="text-xs leading-none select-none">{day}</span>

            {/* Indian Gazetted Holiday Indicator (Top-Right) */}
            {isHolidayDate && !isStart && !isEnd && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#1E293B] dark:bg-sky-400 ring-1 ring-white dark:ring-[#1E293B]" />
            )}

            {/* Long Weekend / Existing Booking Indicator (Bottom) */}
            {!isStart && !isEnd && (isBlockedDate || isBookedDate) ? (
              <span
                className={`absolute bottom-0.5 w-1.5 h-1.5 rounded-full ring-1 ring-white dark:ring-[#1E293B] ${
                  isBlockedDate ? "bg-rose-500" : "bg-amber-500"
                }`}
              />
            ) : (
              !isHolidayDate &&
              isLwDate &&
              !isStart &&
              !isEnd && (
                <span className="absolute bottom-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-[#1E293B]" />
              )
            )}
          </button>
        </div>
      );
    }

    return cells;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 450, damping: 32 }}
      className="relative z-50 flex flex-col bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-[0_20px_60px_rgba(0,0,0,0.28)] overflow-hidden w-[min(94vw,640px)] p-3.5 text-slate-900 dark:text-slate-100"
    >
      {/* Header: Check-in / Check-out Animated Pills + Quick Weekend & Long Weekend */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0F172A] rounded-full relative max-w-full border border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => updateSide("checkin")}
            className={`relative z-10 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              currentSide === "checkin"
                ? "text-slate-900 dark:text-white"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Check in: {checkinDate ? formatShortMonthDay(checkinDate) : "Select date"}
            {currentSide === "checkin" && (
              <motion.div
                layoutId="adminDateHeaderPill"
                className="absolute inset-0 bg-white dark:bg-[#334155] rounded-full shadow-xs -z-10"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => updateSide("checkout")}
            className={`relative z-10 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              currentSide === "checkout"
                ? "text-slate-900 dark:text-white"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Check out: {checkoutDate ? formatShortMonthDay(checkoutDate) : "Select date"}
            {currentSide === "checkout" && (
              <motion.div
                layoutId="adminDateHeaderPill"
                className="absolute inset-0 bg-white dark:bg-[#334155] rounded-full shadow-xs -z-10"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={handleSelectWeekend}
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap bg-slate-100 hover:bg-slate-200 dark:bg-[#0F172A] dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
          >
            This Weekend
          </button>
          {nextLw && (
            <button
              type="button"
              onClick={handleSelectUpcomingLongWeekend}
              title={nextLw.title}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 cursor-pointer transition-colors flex items-center gap-1 max-w-[175px]"
            >
              <Sparkles className="w-3 h-3 text-emerald-500 shrink-0" />
              <span className="truncate">{nextLw.title}</span>
            </button>
          )}
        </div>
      </div>

      <ScrollArea type="auto" className="max-h-[420px] w-full">
        <div className="pr-1">
          {/* Upcoming Indian Gazetted Holidays Strip */}
          {upcomingHolidays.length > 0 && (
            <div className="mb-3 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 inline-block" />
                  Upcoming Indian Gazetted Holidays
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
                  Tap to jump & select dates
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {upcomingHolidays.map((h) => (
                  <button
                    key={`${h.date}-${h.name}`}
                    type="button"
                    onClick={() => handleSelectHoliday(h)}
                    className="px-2.5 py-1 rounded-lg text-[11px] bg-slate-50 hover:bg-slate-100 dark:bg-[#0F172A] dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium shrink-0 cursor-pointer transition-colors flex items-center gap-1.5"
                  >
                    <Tag className="w-2.5 h-2.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>{h.name}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      ({formatShortMonthDay(h.date)})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dual Month Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 relative">
            {/* Left Month */}
            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <button
                  type="button"
                  onClick={() => navigateMonth("prev")}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                  {MONTH_NAMES[leftYm.month - 1]} {leftYm.year}
                </h4>
                <button
                  type="button"
                  onClick={() => navigateMonth("next")}
                  className="flex md:hidden w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="hidden md:block w-7" />
              </div>

              <div className="grid grid-cols-7 text-center mb-1">
                {WEEKDAYS_SHORT.map((d) => (
                  <span
                    key={d}
                    className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
                  >
                    {d}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7">{renderMonth(leftYm)}</div>
            </div>

            {/* Right Month (Desktop >= md) */}
            <div className="hidden md:block">
              <div className="flex items-center justify-between mb-2 px-1">
                <div className="w-7" />
                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                  {MONTH_NAMES[rightYm.month - 1]} {rightYm.year}
                </h4>
                <button
                  type="button"
                  onClick={() => navigateMonth("next")}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 text-center mb-1">
                {WEEKDAYS_SHORT.map((d) => (
                  <span
                    key={d}
                    className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase"
                  >
                    {d}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7">{renderMonth(rightYm)}</div>
            </div>
          </div>

          {/* Holiday Tooltip Banner & Legend */}
          <div className="min-h-6 mt-2.5 flex items-center">
            <AnimatePresence mode="wait">
              {tooltipHoliday ? (
                <motion.div
                  key="tooltip"
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5 text-[11px] text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-[#0F172A] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 inline-block shrink-0" />
                  <span>{tooltipHoliday.date}:</span>
                  <span>{tooltipHoliday.name} (Gazetted Holiday)</span>
                </motion.div>
              ) : (
                <div
                  key="legend"
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-[#1E293B] dark:bg-sky-400 inline-block" />
                    Indian Gazetted Holiday
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                    Long Weekend
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                    Has Booking
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                    Host Blocked
                  </span>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </ScrollArea>

      {/* Footer: Selection Summary + Clear / Done */}
      <div className="shrink-0 flex items-center justify-between gap-2 pt-2.5 mt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          {nightsCount ? (
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {nightsCount} {nightsCount === 1 ? "night" : "nights"} selected
            </span>
          ) : checkinDate ? (
            <span className="text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Select check-out date
            </span>
          ) : (
            <span>Select check-in date</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {(checkinDate || checkoutDate) && (
            <button
              type="button"
              onClick={clearDates}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline cursor-pointer transition-colors"
            >
              Clear dates
            </button>
          )}

          {onClose && (
            <button
              type="button"
              disabled={!checkinDate || !checkoutDate}
              onClick={() => {
                if (checkinDate && checkoutDate) onClose();
              }}
              className={`text-xs font-bold px-4 py-1.5 rounded-xl transition-all ${
                checkinDate && checkoutDate
                  ? "bg-[#1E293B] hover:bg-[#334155] dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 cursor-pointer"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed opacity-60"
              }`}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
