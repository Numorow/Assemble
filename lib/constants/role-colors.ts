// Curated palette for role (classification) colours. The chosen hex is stored
// on classifications.color and rendered as a footer bar on schedule shift
// boxes. Kept distinct + legible against both light and dark chip backgrounds.
export const ROLE_COLORS: { name: string; value: string }[] = [
  { name: "Rose", value: "#e11d48" },
  { name: "Orange", value: "#ea580c" },
  { name: "Amber", value: "#d97706" },
  { name: "Yellow", value: "#ca8a04" },
  { name: "Lime", value: "#65a30d" },
  { name: "Green", value: "#16a34a" },
  { name: "Teal", value: "#0d9488" },
  { name: "Cyan", value: "#0891b2" },
  { name: "Blue", value: "#2563eb" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Violet", value: "#7c3aed" },
  { name: "Fuchsia", value: "#c026d3" },
  { name: "Pink", value: "#db2777" },
  { name: "Slate", value: "#64748b" },
];

const VALID = new Set(ROLE_COLORS.map((c) => c.value));

/** True when a stored value is one of our palette colours. */
export function isRoleColor(value: string | null | undefined): value is string {
  return !!value && VALID.has(value);
}
