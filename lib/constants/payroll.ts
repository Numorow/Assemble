// Kyron payroll constants. Hours-only model (no $ rates this phase).
export const ORDINARY_HOURS_FORTNIGHT = 76;
export const ORDINARY_MINUTES_FORTNIGHT = ORDINARY_HOURS_FORTNIGHT * 60; // 4560
export const PAY_PERIOD_DAYS = 14;

export type PayCategory =
  | "ordinary"
  | "overtime"
  | "saturday"
  | "sunday"
  | "public_holiday"
  | "toil";

export const PAY_CATEGORY_LABELS: Record<PayCategory, string> = {
  ordinary: "Ordinary",
  overtime: "Overtime",
  saturday: "Saturday",
  sunday: "Sunday",
  public_holiday: "Public holiday",
  toil: "TOIL",
};

export const PAY_CATEGORY_SHORT: Record<PayCategory, string> = {
  ordinary: "Ord",
  overtime: "OT",
  saturday: "Sat",
  sunday: "Sun",
  public_holiday: "PH",
  toil: "TOIL",
};

/** timesheets column name for each category's minutes. */
export const PAY_CATEGORY_COLUMN: Record<PayCategory, string> = {
  ordinary: "ordinary_minutes",
  overtime: "overtime_minutes",
  saturday: "saturday_minutes",
  sunday: "sunday_minutes",
  public_holiday: "public_holiday_minutes",
  toil: "toil_minutes",
};
