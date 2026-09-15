/** Matches hitlists INSERT RLS (has_role([super_admin,admin,scheduler,site_lead])). */
export const HITLIST_CREATOR_ROLES = [
  "super_admin",
  "admin",
  "scheduler",
  "site_lead",
] as const;

/** Staff branch of can_manage_hitlist(); supervisors, creators and the
 *  event's site lead / PM are resolved per list, not per role. */
export const HITLIST_MANAGER_ROLES = ["super_admin", "admin", "scheduler"] as const;

/** Staff who can see every list regardless of event membership
 *  (can_access_hitlist() staff branch). */
export const HITLIST_VIEW_ALL_ROLES = [
  "super_admin",
  "admin",
  "scheduler",
  "read_only_manager",
] as const;

export const HITLIST_STATUSES = ["open", "closed"] as const;
export type HitlistStatus = (typeof HITLIST_STATUSES)[number];

export const HITLIST_PHOTO_BUCKET = "hitlist-photos";

/** Photos are resized on the phone before upload (lib/images/compress.ts). */
export const PHOTO_MAX_EDGE = 1600;
export const PHOTO_JPEG_QUALITY = 0.82;
/** Hard ceiling on what we will even try to decode. */
export const PHOTO_MAX_INPUT_BYTES = 25 * 1024 * 1024;
export const MAX_PHOTOS_PER_TASK = 6;

export const MARKUP_COLOURS = [
  { name: "Red", hex: "#EF4444" },
  { name: "Gold", hex: "#FCD700" },
  { name: "White", hex: "#FFFFFF" },
  { name: "Black", hex: "#1E1C1A" },
] as const;

export const TASK_TITLE_MAX = 300;
export const TASK_NOTES_MAX = 2000;
export const HITLIST_NAME_MAX = 120;
