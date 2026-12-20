export type Language = 'en' | 'zh';
export type CalendarDate = { year: number; month: number; day: number };

// Parse a "YYYY-MM-DD" calendar-date string into components without
// timezone shifts (new Date("2026-12-14") parses as UTC midnight).
export const parseCalendarDate = (dateString: string): CalendarDate | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
};

export const sameCalendarDate = (a: CalendarDate, b: CalendarDate) =>
  a.year === b.year && a.month === b.month && a.day === b.day;

// Add calendar days to a YYYY-MM-DD date, computed at local noon to avoid
// midnight/UTC timezone shifts.
export const addDays = (dateString: string, days: number): string => {
  const parsed = parseCalendarDate(dateString);
  if (!parsed) return dateString;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day, 12);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// Format a YYYY-MM-DD calendar date for display without timezone shifts.
export const formatCalendarDate = (dateString: string, lang: Language): string => {
  const parsed = parseCalendarDate(dateString);
  if (!parsed) return dateString;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day, 12);
  return date.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

export const locationTodayISO = (): string => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
