// Document kinds are stored as free text on documents.kind. "Other" gets a
// user-supplied description appended as "Other: <description>"; displayKind()
// renders that back as "Other — <description>".

export const OTHER_KIND = "Other";

export const DOCUMENT_KINDS = [
  "Identification",
  "Employment contract",
  "Bank details",
  "Superannuation",
  "Tax file declaration",
  "White Card",
  "High Risk Work Licence",
  "Forklift ticket",
  "Telehandler competency",
  "Working at Heights",
  "First Aid",
  OTHER_KIND,
];

export function displayKind(kind: string | null): string {
  if (!kind) return "Document";
  if (kind.startsWith(`${OTHER_KIND}: `))
    return `${OTHER_KIND} — ${kind.slice(OTHER_KIND.length + 2)}`;
  return kind;
}
