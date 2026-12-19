/**
 * Bornes de journée dans le fuseau horaire de la boutique.
 * Les dates de vente sont stockées en UTC ; le « jour » métier est celui du
 * fuseau de la boutique (par défaut Indian/Comoro).
 */

export const BUSINESS_TIME_ZONE = process.env.BUSINESS_TIME_ZONE ?? "Indian/Comoro";

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return asUtc - date.getTime();
}

export function startOfDayInTimeZone(date: Date, timeZone = BUSINESS_TIME_ZONE): Date {
  const offset = timeZoneOffsetMs(date, timeZone);
  const local = new Date(date.getTime() + offset);
  const localStart = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
  );
  return new Date(localStart - offset);
}

export function nextDayInTimeZone(date: Date, timeZone = BUSINESS_TIME_ZONE): Date {
  const start = startOfDayInTimeZone(date, timeZone);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export function dayRangeInTimeZone(
  date: Date,
  timeZone = BUSINESS_TIME_ZONE,
): { start: Date; end: Date } {
  return {
    start: startOfDayInTimeZone(date, timeZone),
    end: nextDayInTimeZone(date, timeZone),
  };
}
