// Availability kinds. The scheduler conflict engine treats "unavailable" and
// "leave" as blocking (see lib/scheduling/conflicts.ts).
export const AVAILABILITY_KINDS = [
  "unavailable",
  "leave",
  "available",
  "preferred",
  "tentative",
] as const;

export type AvailabilityKind = (typeof AVAILABILITY_KINDS)[number];

export const AVAILABILITY_LABELS: Record<AvailabilityKind, string> = {
  unavailable: "Unavailable",
  leave: "On leave",
  available: "Available",
  preferred: "Preferred",
  tentative: "Tentative",
};

export const AVAILABILITY_STYLES: Record<AvailabilityKind, string> = {
  unavailable: "bg-destructive/10 text-destructive",
  leave: "bg-destructive/10 text-destructive",
  available: "bg-success/10 text-success",
  preferred: "bg-success/10 text-success",
  tentative: "bg-warning/15 text-warning",
};
