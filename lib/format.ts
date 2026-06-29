import { format, parseISO } from "date-fns";

export function formatDate(d?: string | null): string {
  if (!d) return "—";
  try {
    return format(parseISO(d), "d MMM yyyy");
  } catch {
    return d;
  }
}

export function formatDateTime(d?: string | null): string {
  if (!d) return "—";
  try {
    return format(parseISO(d), "d MMM yyyy, h:mma");
  } catch {
    return d;
  }
}
