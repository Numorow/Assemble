-- Licences: support a free-text "Other" type and an explicit no-expiry flag.
--
-- * other_description — set when the licence doesn't match a seeded
--   licence_types row (licence_type_id stays null in that case).
-- * no_expiry — some licence types (e.g. RSA in some states, White Card)
--   never expire; distinguishes "no expiry" from "expiry not provided".

alter table public.licences
  add column other_description text,
  add column no_expiry boolean not null default false;

-- A licence must have either a known type or an "other" description.
-- Safe to add: all existing rows have licence_type_id set.
alter table public.licences
  add constraint licences_type_or_other
  check (licence_type_id is not null or other_description is not null);
