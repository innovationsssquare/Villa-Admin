"use client";

import { useEffect, useMemo, useState } from "react";
import { getBaseUrl } from "@/lib/API/Baseurl";

const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const getTodayIstKey = () => istDateFormatter.format(new Date());

// Instant zero-latency fallback holidays for 2026 before live backend responds
const STATIC_GAZETTED_HOLIDAYS_2026 = [
  { date: "2026-01-01", name: "New Year's Day", isPublic: true },
  { date: "2026-01-14", name: "Makar Sankranti / Pongal", isPublic: false },
  { date: "2026-01-26", name: "Republic Day", isPublic: true },
  { date: "2026-02-15", name: "Maha Shivratri", isPublic: true },
  { date: "2026-03-04", name: "Holi", isPublic: true },
  { date: "2026-03-21", name: "Eid-ul-Fitr (Ramzan Id)", isPublic: true },
  { date: "2026-03-26", name: "Rama Navami", isPublic: true },
  { date: "2026-03-31", name: "Mahavir Jayanti", isPublic: true },
  { date: "2026-04-03", name: "Good Friday", isPublic: true },
  { date: "2026-04-14", name: "Dr. B.R. Ambedkar Jayanti", isPublic: true },
  { date: "2026-05-01", name: "Maharashtra Day / Labour Day", isPublic: true },
  { date: "2026-05-28", name: "Bakrid / Eid-ul-Adha", isPublic: true },
  { date: "2026-06-26", name: "Muharram", isPublic: true },
  { date: "2026-08-15", name: "Independence Day", isPublic: true },
  { date: "2026-08-26", name: "Milad un-Nabi", isPublic: true },
  { date: "2026-09-04", name: "Janmashtami", isPublic: true },
  { date: "2026-09-14", name: "Ganesh Chaturthi", isPublic: true },
  { date: "2026-10-02", name: "Mahatma Gandhi Jayanti", isPublic: true },
  { date: "2026-10-20", name: "Dussehra (Vijayadashami)", isPublic: true },
  { date: "2026-11-08", name: "Diwali (Deepavali)", isPublic: true },
  { date: "2026-11-24", name: "Guru Nanak Jayanti", isPublic: true },
  { date: "2026-12-25", name: "Christmas", isPublic: true },
];

const STATIC_LONG_WEEKENDS_2026 = [
  {
    id: "lw-rep-day",
    title: "Republic Day Long Weekend",
    startDate: "2026-01-24",
    endDate: "2026-01-26",
    totalDays: 3,
    holidayNames: ["Republic Day"],
  },
  {
    id: "lw-good-friday",
    title: "Good Friday Easter Weekend",
    startDate: "2026-04-03",
    endDate: "2026-04-05",
    totalDays: 3,
    holidayNames: ["Good Friday"],
  },
  {
    id: "lw-maha-day",
    title: "Maharashtra Day Weekend",
    startDate: "2026-05-01",
    endDate: "2026-05-03",
    totalDays: 3,
    holidayNames: ["Maharashtra Day"],
  },
  {
    id: "lw-gandhi-jayanti",
    title: "Gandhi Jayanti Long Weekend",
    startDate: "2026-10-02",
    endDate: "2026-10-04",
    totalDays: 3,
    holidayNames: ["Mahatma Gandhi Jayanti"],
  },
  {
    id: "lw-christmas",
    title: "Christmas Year-End Getaway",
    startDate: "2026-12-25",
    endDate: "2026-12-27",
    totalDays: 3,
    holidayNames: ["Christmas"],
  },
];

const expandDateKeysUtc = (startStr, endStr) => {
  const s = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(startStr || ""));
  const e = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(endStr || ""));
  if (!s || !e) return [];
  const curr = new Date(Date.UTC(Number(s[1]), Number(s[2]) - 1, Number(s[3])));
  const end = new Date(Date.UTC(Number(e[1]), Number(e[2]) - 1, Number(e[3])));
  const out = [];
  while (curr <= end && out.length < 31) {
    const y = curr.getUTCFullYear();
    const m = String(curr.getUTCMonth() + 1).padStart(2, "0");
    const d = String(curr.getUTCDate()).padStart(2, "0");
    out.push(`${y}-${m}-${d}`);
    curr.setUTCDate(curr.getUTCDate() + 1);
  }
  return out;
};

function buildInitialHolidayData(year) {
  const staticHolidays = year === 2026 ? STATIC_GAZETTED_HOLIDAYS_2026 : [];
  const staticLongWeekends = year === 2026 ? STATIC_LONG_WEEKENDS_2026 : [];

  const map = {};
  const dates = [];
  staticHolidays.forEach((h) => {
    map[h.date] = h.name;
    dates.push(h.date);
  });

  const lwDates = [];
  staticLongWeekends.forEach((lw) => {
    lwDates.push(...expandDateKeysUtc(lw.startDate, lw.endDate));
  });

  return {
    allHolidays: staticHolidays,
    holidayDates: dates,
    holidayMap: map,
    holidaySet: new Set(dates),
    longWeekendDates: lwDates,
    longWeekendSet: new Set(lwDates),
    longWeekends: staticLongWeekends,
    totalLongWeekends: staticLongWeekends.length,
  };
}

function mergeHolidayData(base, apiData) {
  const map = { ...base.holidayMap };
  (apiData.allHolidays || []).forEach((h) => {
    if (h?.date && h?.name) {
      map[h.date] = h.name;
    }
  });

  const longWeekendSet = new Set([
    ...Array.from(base.longWeekendSet),
    ...(apiData.longWeekendDates || []),
  ]);
  const holidaySet = new Set(Object.keys(map));

  const allHolidays =
    Array.isArray(apiData.allHolidays) && apiData.allHolidays.length > 0
      ? apiData.allHolidays
      : base.allHolidays;

  const longWeekends =
    Array.isArray(apiData.longWeekends) && apiData.longWeekends.length > 0
      ? apiData.longWeekends
      : base.longWeekends;

  return {
    allHolidays,
    holidayDates: Array.from(holidaySet),
    holidayMap: map,
    holidaySet,
    longWeekendDates: Array.from(longWeekendSet),
    longWeekendSet,
    longWeekends,
    totalLongWeekends: apiData.totalLongWeekends || longWeekends.length,
  };
}

const holidayCache = {};

export function useIndianHolidays(years = []) {
  const yearKey = (Array.isArray(years) ? years : [years])
    .map((y) => Number(y))
    .filter((y) => Number.isFinite(y) && y >= 2024 && y <= 2035)
    .sort()
    .join(",");

  const normalizedYears = useMemo(() => {
    const currentYear = Number(getTodayIstKey().slice(0, 4)) || 2026;
    const parsed = yearKey
      ? yearKey.split(",").map(Number)
      : [currentYear];
    return Array.from(new Set(parsed));
  }, [yearKey]);

  const [fetchedByYear, setFetchedByYear] = useState({});

  useEffect(() => {
    const baseUrl = getBaseUrl();
    const missingYears = normalizedYears.filter((yr) => !holidayCache[yr] && !fetchedByYear[yr]);
    if (missingYears.length === 0) return;

    let active = true;
    Promise.all(
      missingYears.map(async (yr) => {
        const initial = buildInitialHolidayData(yr);
        try {
          const res = await fetch(`${baseUrl}/User/holidays/long-weekends?year=${yr}`);
          if (!res.ok) return [yr, initial];
          const json = await res.json();
          if (json?.success && json?.data) {
            const merged = mergeHolidayData(initial, json.data);
            holidayCache[yr] = merged;
            return [yr, merged];
          }
        } catch {
          // Fall back silently to static calendar data
        }
        return [yr, initial];
      })
    ).then((entries) => {
      if (!active) return;
      setFetchedByYear((prev) => {
        const next = { ...prev };
        entries.forEach(([yr, payload]) => {
          next[yr] = payload;
        });
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [normalizedYears, fetchedByYear]);

  const combinedData = useMemo(() => {
    const map = {};
    const holidayList = [];
    const lwSet = new Set();
    const lwList = [];
    const seenHolidays = new Set();
    const seenLw = new Set();

    normalizedYears.forEach((yr) => {
      const payload = holidayCache[yr] || fetchedByYear[yr] || buildInitialHolidayData(yr);
      Object.assign(map, payload.holidayMap);
      (payload.allHolidays || []).forEach((h) => {
        const key = `${h.date}-${h.name}`;
        if (!seenHolidays.has(key)) {
          seenHolidays.add(key);
          holidayList.push(h);
        }
      });
      (payload.longWeekendDates || []).forEach((d) => lwSet.add(d));
      (payload.longWeekends || []).forEach((lw) => {
        const key = lw.id || `${lw.startDate}-${lw.endDate}`;
        if (!seenLw.has(key)) {
          seenLw.add(key);
          lwList.push(lw);
        }
      });
    });

    holidayList.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    lwList.sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));

    return {
      allHolidays: holidayList,
      holidayMap: map,
      holidaySet: new Set(Object.keys(map)),
      longWeekendSet: lwSet,
      longWeekends: lwList,
    };
  }, [normalizedYears, fetchedByYear]);

  const helpers = useMemo(() => {
    const todayStr = getTodayIstKey();
    const isHoliday = (dateStr) => Boolean(combinedData.holidayMap?.[dateStr]);
    const getHolidayName = (dateStr) => combinedData.holidayMap?.[dateStr] || null;
    const isLongWeekend = (dateStr) => Boolean(combinedData.longWeekendSet?.has(dateStr));

    const getNextLongWeekend = () => {
      if (!combinedData.longWeekends.length) return null;
      return (
        combinedData.longWeekends.find((lw) => lw.endDate >= todayStr) ||
        combinedData.longWeekends[0]
      );
    };

    return {
      isHoliday,
      getHolidayName,
      isLongWeekend,
      getNextLongWeekend,
    };
  }, [combinedData]);

  return {
    ...combinedData,
    ...helpers,
  };
}
