/** Ngày hôm nay YYYY-MM-DD ở múi giờ `tz`. */
export const today = (tz: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, dateStyle: "short" }).format(now);
