-- Per-role colour, shown as a footer bar on schedule shift boxes.
-- Stores a hex value chosen from a fixed palette (lib/constants/role-colors.ts);
-- null = no colour set (box shows no footer bar).
alter table public.classifications add column color text;
