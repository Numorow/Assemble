-- Adds 4 pay-rate tiers + 4 mirrored charge-rate tiers to classifications
-- (Shift roles). Rates are role-based only (no per-employee overrides).
-- NULL = "not yet configured" (distinct from a genuine $0 rate) so the UI
-- can show a "rate not set" state instead of silently reporting $0.

alter table public.classifications
  add column if not exists pay_rate_ordinary          numeric(10,2),
  add column if not exists pay_rate_saturday           numeric(10,2),
  add column if not exists pay_rate_sunday             numeric(10,2),
  add column if not exists pay_rate_public_holiday     numeric(10,2),
  add column if not exists charge_rate_ordinary        numeric(10,2),
  add column if not exists charge_rate_saturday        numeric(10,2),
  add column if not exists charge_rate_sunday          numeric(10,2),
  add column if not exists charge_rate_public_holiday  numeric(10,2);

alter table public.classifications
  add constraint classifications_pay_rate_ordinary_nonneg
    check (pay_rate_ordinary is null or pay_rate_ordinary >= 0),
  add constraint classifications_pay_rate_saturday_nonneg
    check (pay_rate_saturday is null or pay_rate_saturday >= 0),
  add constraint classifications_pay_rate_sunday_nonneg
    check (pay_rate_sunday is null or pay_rate_sunday >= 0),
  add constraint classifications_pay_rate_public_holiday_nonneg
    check (pay_rate_public_holiday is null or pay_rate_public_holiday >= 0),
  add constraint classifications_charge_rate_ordinary_nonneg
    check (charge_rate_ordinary is null or charge_rate_ordinary >= 0),
  add constraint classifications_charge_rate_saturday_nonneg
    check (charge_rate_saturday is null or charge_rate_saturday >= 0),
  add constraint classifications_charge_rate_sunday_nonneg
    check (charge_rate_sunday is null or charge_rate_sunday >= 0),
  add constraint classifications_charge_rate_public_holiday_nonneg
    check (charge_rate_public_holiday is null or charge_rate_public_holiday >= 0);

comment on column public.classifications.pay_rate_ordinary is
  'Hourly pay rate ($/hr) for ordinary-hours shifts of this role. NULL = not yet configured.';
comment on column public.classifications.pay_rate_saturday is
  'Hourly pay rate ($/hr) for Saturday shifts of this role. NULL = not yet configured.';
comment on column public.classifications.pay_rate_sunday is
  'Hourly pay rate ($/hr) for Sunday shifts of this role. NULL = not yet configured.';
comment on column public.classifications.pay_rate_public_holiday is
  'Hourly pay rate ($/hr) for public-holiday shifts of this role. NULL = not yet configured.';
comment on column public.classifications.charge_rate_ordinary is
  'Hourly client bill-out rate ($/hr) for ordinary-hours shifts of this role. NULL = not yet configured.';
comment on column public.classifications.charge_rate_saturday is
  'Hourly client bill-out rate ($/hr) for Saturday shifts of this role. NULL = not yet configured.';
comment on column public.classifications.charge_rate_sunday is
  'Hourly client bill-out rate ($/hr) for Sunday shifts of this role. NULL = not yet configured.';
comment on column public.classifications.charge_rate_public_holiday is
  'Hourly client bill-out rate ($/hr) for public-holiday shifts of this role. NULL = not yet configured.';
