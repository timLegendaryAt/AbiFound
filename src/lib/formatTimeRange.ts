/**
 * Smart time formatting for calendar events.
 * Rules:
 * - Never show :00 (display "3" not "3:00")
 * - Only show minutes when not on the hour (9:15, 9:30)
 * - Never repeat AM/PM when both times share the same period (3-4PM not 3PM-4PM)
 * - Show both AM/PM when they differ (9AM-2PM)
 */

function formatTimePart(date: Date): string {
  let hours = date.getHours();
  const minutes = date.getMinutes();
  hours = hours % 12 || 12;
  const minuteStr = minutes > 0 ? `:${minutes.toString().padStart(2, "0")}` : "";
  return `${hours}${minuteStr}`;
}

function getPeriod(date: Date): string {
  return date.getHours() < 12 ? "AM" : "PM";
}

export function formatTime(date: Date): string {
  return `${formatTimePart(date)}${getPeriod(date)}`;
}

export function formatTimeRange(start: Date, end?: Date | null): string {
  if (!end) return formatTime(start);

  const startPeriod = getPeriod(start);
  const endPeriod = getPeriod(end);

  if (startPeriod === endPeriod) {
    return `${formatTimePart(start)}-${formatTimePart(end)}${endPeriod}`;
  }

  return `${formatTimePart(start)}${startPeriod}-${formatTimePart(end)}${endPeriod}`;
}
