"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format/currency";
import type { RoleRow } from "@/lib/queries/settings";

type RateFieldPair = {
  tier: string;
  payField: "pay_rate_ordinary" | "pay_rate_saturday" | "pay_rate_sunday" | "pay_rate_public_holiday";
  chargeField:
    | "charge_rate_ordinary"
    | "charge_rate_saturday"
    | "charge_rate_sunday"
    | "charge_rate_public_holiday";
};

const TIERS: RateFieldPair[] = [
  { tier: "Ordinary", payField: "pay_rate_ordinary", chargeField: "charge_rate_ordinary" },
  { tier: "Saturday", payField: "pay_rate_saturday", chargeField: "charge_rate_saturday" },
  { tier: "Sunday", payField: "pay_rate_sunday", chargeField: "charge_rate_sunday" },
  {
    tier: "Public Holiday",
    payField: "pay_rate_public_holiday",
    chargeField: "charge_rate_public_holiday",
  },
];

type RatePatch = Partial<
  Record<
    | "pay_rate_ordinary"
    | "pay_rate_saturday"
    | "pay_rate_sunday"
    | "pay_rate_public_holiday"
    | "charge_rate_ordinary"
    | "charge_rate_saturday"
    | "charge_rate_sunday"
    | "charge_rate_public_holiday",
    number | null
  >
>;

type FieldState = Record<string, string>;

function toFieldState(role: RoleRow | null): FieldState {
  const state: FieldState = {};
  for (const { payField, chargeField } of TIERS) {
    state[payField] = role?.[payField] != null ? String(role[payField]) : "";
    state[chargeField] = role?.[chargeField] != null ? String(role[chargeField]) : "";
  }
  return state;
}

function parseField(v: string): number | null {
  const trimmed = v.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function RatesDialog({
  role,
  pending,
  onClose,
  onSave,
}: {
  role: RoleRow | null;
  pending: boolean;
  onClose: () => void;
  onSave: (patch: RatePatch) => void;
}) {
  const [fields, setFields] = useState<FieldState>({});

  useEffect(() => {
    setFields(toFieldState(role));
  }, [role]);

  function set(field: string, value: string) {
    // Only allow digits and a single decimal point — keeps the input free-typing
    // while preventing garbage values from reaching state.
    if (value !== "" && !/^\d*\.?\d{0,2}$/.test(value)) return;
    setFields((f) => ({ ...f, [field]: value }));
  }

  return (
    <Dialog open={!!role} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{role?.name} — pay &amp; charge rates</DialogTitle>
          <DialogDescription>
            Hourly rates for each pay tier. Pay is what Kyron pays crew in this role;
            charge is what Kyron bills the client. Leave a field blank to mark it as not
            yet configured.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-hidden rounded-lg border">
          <div className="grid grid-cols-[1fr_1fr_1fr_1fr] items-center gap-x-4 gap-y-1 bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">
            <span>Tier</span>
            <span>Pay rate ($/hr)</span>
            <span>Charge rate ($/hr)</span>
            <span className="text-right">Margin</span>
          </div>
          <div className="divide-y">
            {TIERS.map(({ tier, payField, chargeField }) => {
              const pay = parseField(fields[payField] ?? "");
              const charge = parseField(fields[chargeField] ?? "");
              const margin = pay != null && charge != null ? charge - pay : null;
              return (
                <div
                  key={tier}
                  className="grid grid-cols-[1fr_1fr_1fr_1fr] items-center gap-x-4 px-4 py-3"
                >
                  <Label htmlFor={`${payField}`} className="text-sm font-medium">
                    {tier}
                  </Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id={payField}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={fields[payField] ?? ""}
                      onChange={(e) => set(payField, e.target.value)}
                      disabled={pending}
                      className="pl-6"
                    />
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id={chargeField}
                      inputMode="decimal"
                      placeholder="0.00"
                      value={fields[chargeField] ?? ""}
                      onChange={(e) => set(chargeField, e.target.value)}
                      disabled={pending}
                      className="pl-6"
                    />
                  </div>
                  <span
                    className={
                      margin == null
                        ? "text-right text-sm text-muted-foreground"
                        : "text-right text-sm font-medium text-foreground"
                    }
                  >
                    {margin == null ? "—" : `${formatMoney(margin)}/hr`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const patch: RatePatch = {};
              for (const { payField, chargeField } of TIERS) {
                patch[payField] = parseField(fields[payField] ?? "");
                patch[chargeField] = parseField(fields[chargeField] ?? "");
              }
              onSave(patch);
            }}
            disabled={pending}
          >
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save rates
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
