import { dateFormatter } from "./intl";

// Operation dates are the user's local calendar day, "YYYY-MM-DD" (spec 5.2); never shifted through UTC.

const pad = (value: number) => String(value).padStart(2, "0");

export const toLocalDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Order of two "YYYY-MM-DD" dates or ISO times: plain comparison, much cheaper than localeCompare in long lists.
export const compareIso = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const todayLocal = () => toLocalDate(new Date());

// Noon avoids DST edges when stepping days.
export const parseLocalDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

export const addDays = (value: string, days: number) => {
  const date = parseLocalDate(value);
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
};

const safeFormat = (date: Date, lang: string, options: Intl.DateTimeFormatOptions) => {
  try {
    return dateFormatter(lang, options).format(date);
  } catch {
    return date.toDateString();
  }
};

// "5 November 2026 (Thu)"
export const formatLongDate = (value: string, lang: string) => {
  const date = parseLocalDate(value);
  const main = safeFormat(date, lang, { day: "numeric", month: "long", year: "numeric" });
  const weekday = safeFormat(date, lang, { weekday: "short" });
  return `${main} (${weekday})`;
};

// "24 September": the title of a day's window; the year only when it isn't this one.
export const formatDayTitle = (value: string, lang: string) =>
  safeFormat(parseLocalDate(value), lang, {
    day: "numeric",
    month: "long",
    ...(value.slice(0, 4) !== todayLocal().slice(0, 4) && { year: "numeric" }),
  });

export const formatShortDay = (value: string, lang: string) => safeFormat(parseLocalDate(value), lang, { day: "numeric", month: "short" });

export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export const formatMonthName = (year: number, month: number, lang: string, style: "long" | "short" = "long") =>
  capitalize(safeFormat(new Date(year, month, 1, 12), lang, { month: style }));

export const formatMonthTitle = (year: number, month: number, lang: string) =>
  safeFormat(new Date(year, month, 1, 12), lang, { month: "long", year: "numeric" });

// Weekday names starting from the user's first day of the week (0 = Sunday).
export const weekdayNames = (lang: string, firstDay: number, style: "short" | "long" = "short") =>
  Array.from({ length: 7 }, (_, i) => {
    const day = (firstDay + i) % 7;
    // 2023-01-01 was a Sunday.
    return safeFormat(new Date(2023, 0, 1 + day, 12), lang, { weekday: style });
  });

// Cells of a month grid: leading blanks (null) so the 1st lands under its weekday.
export const monthGrid = (year: number, month: number, firstDay: number) => {
  const first = new Date(year, month, 1, 12).getDay();
  const blanks = (first - firstDay + 7) % 7;
  const days = new Date(year, month + 1, 0, 12).getDate();
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: days }, (_, i) => toLocalDate(new Date(year, month, i + 1, 12))),
  ];
};
