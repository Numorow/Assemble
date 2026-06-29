import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getSessionUser } from "@/lib/auth";
import {
  getPayPeriod,
  listTimesheetsForPeriod,
  type AdminTimesheet,
} from "@/lib/queries/timesheets";
import { TIMESHEET_MANAGER_ROLES, TIMESHEET_STATUS_LABELS } from "@/lib/constants/timesheets";
import { awstDayKey, formatAwstTime } from "@/lib/time/awst";

export const runtime = "nodejs";

const crewName = (t: AdminTimesheet) =>
  t.employee?.profile?.preferred_name || t.employee?.profile?.full_name || "Unknown";
const h = (m: number) => Math.round((m / 60) * 100) / 100; // decimal hours, 2dp

type Row = Record<string, string | number>;

function buildRows(periodLabel: string, timesheets: AdminTimesheet[]): Row[] {
  return timesheets.map((t) => ({
    Crew: crewName(t),
    "Employee ID": t.employee?.id ?? "",
    "Pay period": periodLabel,
    Event: t.event?.name ?? "",
    Date: t.shift ? awstDayKey(t.shift.start_at) : "",
    "Scheduled start": t.shift ? formatAwstTime(t.shift.start_at) : "",
    "Scheduled end": t.shift ? formatAwstTime(t.shift.end_at) : "",
    "Actual start": t.clock_entry?.clock_in_at ? formatAwstTime(t.clock_entry.clock_in_at) : "",
    "Actual end": t.clock_entry?.clock_out_at ? formatAwstTime(t.clock_entry.clock_out_at) : "",
    "Break (min)": t.break_minutes,
    "Total (h)": h(t.worked_minutes),
    "Ordinary (h)": h(t.ordinary_minutes),
    "Overtime (h)": h(t.overtime_minutes),
    "Saturday (h)": h(t.saturday_minutes),
    "Sunday (h)": h(t.sunday_minutes),
    "Public holiday (h)": h(t.public_holiday_minutes),
    "TOIL (h)": h(t.toil_minutes),
    Status: TIMESHEET_STATUS_LABELS[t.status],
  }));
}

function toCsv(rows: Row[]): string {
  if (!rows.length) return "No timesheets in this period.";
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [
    headers.join(","),
    ...rows.map((r) => headers.map((k) => esc(r[k])).join(",")),
  ].join("\r\n");
}

async function toXlsx(rows: Row[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Timesheets");
  const headers = rows.length ? Object.keys(rows[0]) : ["Crew"];
  ws.columns = headers.map((key) => ({ header: key, key, width: Math.max(12, key.length + 2) }));
  rows.forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function toPdf(
  periodLabel: string,
  timesheets: AdminTimesheet[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([595, 842]);
  let y = 800;
  const line = (text: string, opts: { size?: number; b?: boolean; gap?: number } = {}) => {
    const size = opts.size ?? 11;
    if (y < 60) {
      page = doc.addPage([595, 842]);
      y = 800;
    }
    page.drawText(text, { x: 40, y, size, font: opts.b ? bold : font, color: rgb(0.1, 0.1, 0.1) });
    y -= size + (opts.gap ?? 6);
  };

  line("Payroll summary", { size: 18, b: true });
  line(periodLabel, { size: 12 });
  y -= 6;

  const totals = { ordinary: 0, overtime: 0, saturday: 0, sunday: 0, public_holiday: 0, toil: 0, worked: 0 };
  for (const t of timesheets) {
    totals.ordinary += t.ordinary_minutes;
    totals.overtime += t.overtime_minutes;
    totals.saturday += t.saturday_minutes;
    totals.sunday += t.sunday_minutes;
    totals.public_holiday += t.public_holiday_minutes;
    totals.toil += t.toil_minutes;
    totals.worked += t.worked_minutes;
  }
  line("Totals (hours)", { b: true });
  line(
    `Ordinary ${h(totals.ordinary)}   Overtime ${h(totals.overtime)}   Sat ${h(totals.saturday)}   Sun ${h(totals.sunday)}   PH ${h(totals.public_holiday)}   TOIL ${h(totals.toil)}`,
    { size: 10 },
  );
  line(`Total worked: ${h(totals.worked)} h  ·  ${timesheets.length} timesheets`, { b: true });
  y -= 6;

  // per-crew subtotals
  const byCrew = new Map<string, { name: string; worked: number; ot: number }>();
  for (const t of timesheets) {
    const key = t.employee?.id ?? crewName(t);
    const cur = byCrew.get(key) ?? { name: crewName(t), worked: 0, ot: 0 };
    cur.worked += t.worked_minutes;
    cur.ot += t.overtime_minutes;
    byCrew.set(key, cur);
  }
  line("By crew", { b: true });
  for (const c of Array.from(byCrew.values()).sort((a, b) => a.name.localeCompare(b.name))) {
    line(`${c.name} — ${h(c.worked)} h${c.ot > 0 ? ` (incl. ${h(c.ot)} OT)` : ""}`, { size: 10 });
  }
  y -= 6;
  line("Hours only — pay rates are applied in your payroll system.", { size: 8 });

  return doc.save();
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  const canManage =
    !!user &&
    user.roles.some((r) => (TIMESHEET_MANAGER_ROLES as readonly string[]).includes(r));
  if (!canManage) return new Response("Forbidden", { status: 403 });

  const url = new URL(req.url);
  const periodId = url.searchParams.get("period");
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  if (!periodId) return new Response("Missing period", { status: 400 });

  const period = await getPayPeriod(periodId);
  if (!period) return new Response("Pay period not found", { status: 404 });
  const periodLabel = period.label ?? `${period.start_date} – ${period.end_date}`;
  const timesheets = await listTimesheetsForPeriod(periodId);
  const base = `payroll-${period.start_date}`;

  if (format === "xlsx") {
    const buf = await toXlsx(buildRows(periodLabel, timesheets));
    return new Response(buf as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${base}.xlsx"`,
      },
    });
  }
  if (format === "pdf") {
    const bytes = await toPdf(periodLabel, timesheets);
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${base}-summary.pdf"`,
      },
    });
  }
  return new Response(toCsv(buildRows(periodLabel, timesheets)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base}.csv"`,
    },
  });
}
