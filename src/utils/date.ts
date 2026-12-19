const dateOptions = { timeZone: "Asia/Jakarta" };
const wibDate = new Intl.DateTimeFormat("en-CA", {
  ...dateOptions, year: "numeric", month: "2-digit", day: "2-digit",
});
export function eventDateKey(iso: string) {
  const parts = wibDate.formatToParts(new Date(iso));
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)!.value)
    .join("-");
}
export const eventDay = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { ...dateOptions, day: "2-digit" }).format(
    new Date(iso),
  );
export const eventMonth = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { ...dateOptions, month: "short" }).format(
    new Date(iso),
  );
export const eventTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    ...dateOptions,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
export const eventDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    ...dateOptions,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
