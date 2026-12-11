/** Convert between Date objects and <input type="datetime-local"> values (local time). */
export function toLocalInput(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19);
}

export function fromLocalInput(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value.length === 16 ? value + ":00" : value);
  if (Number.isNaN(date.getTime())) throw new Error("That date is not valid: " + value);
  return date;
}

/** Office stores UTC like 2024-03-01T09:30:00Z. */
export function officeToInput(value: string | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : toLocalInput(date);
}

export function inputToOffice(value: string): string {
  const date = fromLocalInput(value);
  return date ? date.toISOString().replace(/\.\d{3}Z$/, "Z") : "";
}
