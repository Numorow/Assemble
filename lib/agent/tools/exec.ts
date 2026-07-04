import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/lib/auth";
import {
  createEvent,
  updateEvent,
  type EventInput,
} from "@/app/(admin)/admin/events/actions";
import {
  createShift,
  updateShift,
  moveShift,
  assignEmployee,
  publishShifts,
} from "@/app/(admin)/admin/schedule/actions";
import { listEvents, getEvent } from "@/lib/queries/events";
import {
  listShiftsInRange,
  listEventRosterShifts,
  listAvailabilityInRange,
  listScheduleEmployees,
} from "@/lib/queries/schedule";
import { listEmployees, listClassifications } from "@/lib/queries/employees";
import { listRoles } from "@/lib/queries/settings";
import {
  listPayPeriods,
  listTimesheetsForPeriod,
  listMissingClockOuts,
  getEventLabour,
} from "@/lib/queries/timesheets";
import {
  awstDayKey,
  awstDateTimeToUtc,
  shiftIsoByDays,
  isoToAwstLocalInput,
  formatAwstDate,
  formatAwstTime,
} from "@/lib/time/awst";
import { sendEmail, isEmailConfigured } from "@/lib/email/resend";
import { logAgentAction } from "@/lib/agent/audit";
import { getAgentSettings } from "@/lib/agent/settings";
import { createPendingApproval, APPROVAL_GATED } from "@/lib/agent/approvals";
import { draftQuote, type QuoteInput } from "@/lib/agent/tools/quote";
import { SCOPED_TOOL_NAMES } from "@/lib/agent/tools/defs";
import type { RoleRates } from "@/lib/payroll/rates";

export type AgentScope =
  | { kind: "panel" }
  | { kind: "room"; roomId: string; eventId: string | null };

export type ToolCtx = {
  user: SessionUser;
  scope: AgentScope;
  /** Panel conversation the run belongs to — required to file approvals. */
  conversationId?: string;
  /** True ONLY when decideApproval executes a stored, admin-confirmed input. */
  approvedExecution?: boolean;
};

export type ToolOutcome = {
  /** Model-facing tool_result content (JSON or markdown). */
  content: string;
  isError?: boolean;
  /** Short human summary for the activity chip. */
  summary: string;
  /** Present when the call was parked as a pending approval card. */
  approval?: { approvalId: string; toolUseId: string; name: string; input: unknown };
};

function ok(payload: unknown, summary: string): ToolOutcome {
  return {
    content: typeof payload === "string" ? payload : JSON.stringify(payload),
    summary,
  };
}

function fail(message: string, summary = "Failed"): ToolOutcome {
  return { content: JSON.stringify({ error: message }), isError: true, summary };
}

/** Case-insensitive unique match on preferred/full name. */
function matchByName<T>(
  rows: T[],
  name: string,
  getNames: (row: T) => (string | null | undefined)[],
): { row?: T; error?: string } {
  const needle = name.trim().toLowerCase();
  if (!needle) return { error: "Empty name" };
  const hits = rows.filter((r) =>
    getNames(r).some((n) => n?.trim().toLowerCase() === needle),
  );
  if (hits.length === 1) return { row: hits[0] };
  const loose = rows.filter((r) =>
    getNames(r).some((n) => n?.toLowerCase().includes(needle)),
  );
  if (hits.length === 0 && loose.length === 1) return { row: loose[0] };
  if (loose.length === 0) return { error: `No match for "${name}"` };
  const names = loose
    .map((r) => getNames(r).find(Boolean))
    .filter(Boolean)
    .slice(0, 6)
    .join(", ");
  return { error: `"${name}" is ambiguous — candidates: ${names}` };
}

function shiftLine(s: {
  id: string;
  start_at: string;
  end_at: string;
  confirm_status: string;
  clock_status: string;
  location: string | null;
  classification: { name: string } | null;
  employee: { profile: { full_name: string | null; preferred_name: string | null } | null } | null;
}) {
  return {
    id: s.id,
    when: `${formatAwstDate(s.start_at)} ${formatAwstTime(s.start_at)}–${formatAwstTime(s.end_at)}`,
    start_local: isoToAwstLocalInput(s.start_at),
    end_local: isoToAwstLocalInput(s.end_at),
    role: s.classification?.name ?? null,
    assignee:
      s.employee?.profile?.preferred_name ??
      s.employee?.profile?.full_name ??
      null,
    confirm_status: s.confirm_status,
    clock_status: s.clock_status,
    location: s.location,
  };
}

export async function executeTool(
  name: string,
  rawInput: unknown,
  ctx: ToolCtx,
  toolUseId = "",
): Promise<ToolOutcome> {
  const input = (rawInput ?? {}) as Record<string, unknown>;
  try {
    if (ctx.scope.kind === "room" && !SCOPED_TOOL_NAMES.has(name)) {
      return fail(
        "This tool isn't available in chat rooms — only in the admin panel.",
        "Not available in chat",
      );
    }
    // Consequential tools never execute off a model call. They file a pending
    // approval; the server runs the STORED input when the admin hits Confirm
    // (decideApproval sets approvedExecution). Prompt injection can't cross this.
    if (APPROVAL_GATED.has(name) && !ctx.approvedExecution) {
      if (!ctx.conversationId || !toolUseId) {
        return fail("This action needs the admin panel (no conversation context).");
      }
      const approvalId = await createPendingApproval({
        conversationId: ctx.conversationId,
        userId: ctx.user.id,
        toolUseId,
        toolName: name,
        input,
      });
      if (!approvalId) return fail("Couldn't create the approval request.");
      return {
        content: JSON.stringify({
          status: "pending_approval",
          note: "The admin has been shown a Confirm/Cancel card for this action. STOP and wait — do not re-call this tool. You'll receive an <approval_result> message with the outcome once they decide.",
        }),
        summary: "Awaiting your approval",
        approval: { approvalId, toolUseId, name, input },
      };
    }

    switch (name) {
      case "get_today_context":
        return await toolTodayContext(ctx);
      case "search_events":
        return await toolSearchEvents(input);
      case "get_event":
        return await toolGetEvent(input, ctx);
      case "create_event":
        return await toolCreateEvent(input, ctx);
      case "update_event":
        return await toolUpdateEvent(input, ctx);
      case "create_shifts":
        return await toolCreateShifts(input, ctx);
      case "update_shift":
        return await toolUpdateShift(input, ctx);
      case "assign_employee":
        return await toolAssignEmployee(input, ctx);
      case "publish_shifts":
        return await toolPublishShifts(input, ctx);
      case "list_employees":
        return await toolListEmployees(input);
      case "check_crew_availability":
        return await toolAvailability(input);
      case "get_rate_card":
        return await toolRateCard();
      case "draft_quote":
        return await toolDraftQuote(input);
      case "get_timesheet_summary":
        return await toolTimesheetSummary(input);
      case "email_admins":
        return await toolEmailAdmins(input, ctx);
      default:
        return fail(`Unknown tool: ${name}`);
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Tool crashed unexpectedly");
  }
}

// ---------------------------------------------------------------- reads

async function toolTodayContext(ctx: ToolCtx): Promise<ToolOutcome> {
  const nowIso = new Date().toISOString();
  const today = awstDayKey(nowIso);
  const todayHuman = `${formatAwstDate(nowIso)} ${today.slice(0, 4)}`;
  if (ctx.scope.kind === "room") {
    return ok({ today, today_human: todayHuman, timezone: "AWST (UTC+8)" }, "Checked the date");
  }

  const dayStart = awstDateTimeToUtc(today, 0, 0);
  const weekEnd = shiftIsoByDays(dayStart, 7);
  const supabase = await createClient();
  const [shifts, events, pendingTs, missing] = await Promise.all([
    listShiftsInRange(dayStart, weekEnd),
    listEvents(),
    supabase
      .from("timesheets")
      .select("id", { count: "exact", head: true })
      .in("status", ["generated", "site_lead_confirmed", "admin_review"]),
    listMissingClockOuts(),
  ]);

  const active = shifts.filter((s) => s.confirm_status !== "cancelled");
  const upcomingEvents = events
    .filter((e) => !["archived", "completed"].includes(e.status))
    .filter((e) => !e.end_date || e.end_date >= today)
    .slice(0, 10)
    .map((e) => ({
      id: e.id,
      name: e.name,
      client: e.client_name,
      status: e.status,
      start_date: e.start_date,
      end_date: e.end_date,
    }));

  return ok(
    {
      today,
      today_human: todayHuman,
      timezone: "AWST (UTC+8)",
      next_7_days: {
        shifts_total: active.length,
        shifts_unfilled: active.filter((s) => !s.assigned_employee_id).length,
        awaiting_crew_response: active.filter((s) =>
          ["sent", "viewed"].includes(s.confirm_status),
        ).length,
      },
      upcoming_events: upcomingEvents,
      timesheets_pending_review: pendingTs.count ?? 0,
      missing_clock_outs: missing.length,
    },
    "Checked today's picture",
  );
}

async function toolSearchEvents(input: Record<string, unknown>): Promise<ToolOutcome> {
  const query = typeof input.query === "string" ? input.query.trim().toLowerCase() : "";
  const status = typeof input.status === "string" ? input.status : null;
  const fromDate = typeof input.from_date === "string" ? input.from_date : null;
  const toDate = typeof input.to_date === "string" ? input.to_date : null;
  const limit = Math.min(Math.max(Number(input.limit) || 20, 1), 50);

  const all = await listEvents();
  const matches = all.filter((e) => {
    if (status && e.status !== status) return false;
    if (query) {
      const hay = [e.name, e.client_name, e.venue_name, e.job_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (fromDate && (e.end_date ?? e.start_date ?? "") < fromDate) return false;
    if (toDate && (e.start_date ?? e.end_date ?? "9999") > toDate) return false;
    return true;
  });

  return ok(
    {
      count: matches.length,
      events: matches.slice(0, limit).map((e) => ({
        id: e.id,
        name: e.name,
        client: e.client_name,
        venue: e.venue_name,
        status: e.status,
        start_date: e.start_date,
        end_date: e.end_date,
        job_number: e.job_number,
      })),
    },
    `Found ${matches.length} event${matches.length === 1 ? "" : "s"}`,
  );
}

async function toolGetEvent(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  // In chat rooms the event is pinned to the room regardless of what was asked.
  const eventId =
    ctx.scope.kind === "room"
      ? ctx.scope.eventId
      : typeof input.event_id === "string"
        ? input.event_id
        : null;
  if (!eventId) {
    return fail(
      ctx.scope.kind === "room"
        ? "This chat room isn't linked to an event."
        : "event_id is required.",
    );
  }
  const [event, shifts] = await Promise.all([
    getEvent(eventId),
    listEventRosterShifts(eventId),
  ]);
  if (!event) return fail("Event not found (or you can't see it).");

  return ok(
    {
      event: {
        id: event.id,
        name: event.name,
        client: event.client_name,
        venue: event.venue_name,
        address: event.address,
        status: event.status,
        start_date: event.start_date,
        end_date: event.end_date,
        bump_in: event.bump_in_at ? isoToAwstLocalInput(event.bump_in_at) : null,
        bump_out: event.bump_out_at ? isoToAwstLocalInput(event.bump_out_at) : null,
        job_number: event.job_number,
        project_manager: event.project_manager?.full_name ?? null,
        site_lead: event.site_lead?.full_name ?? null,
        notes: event.notes,
        link: `/admin/events/${event.id}`,
      },
      shifts: shifts.map(shiftLine),
    },
    `Read "${event.name}"`,
  );
}

async function toolListEmployees(input: Record<string, unknown>): Promise<ToolOutcome> {
  const activeOnly = input.active_only !== false;
  const supabase = await createClient();
  const [employees, skillsRes] = await Promise.all([
    listEmployees(),
    supabase
      .from("employee_skills")
      .select("employee_id, skill:skills(name)"),
  ]);
  const skillsByEmployee = new Map<string, string[]>();
  for (const row of skillsRes.data ?? []) {
    const skill = (row as unknown as { skill: { name: string } | null }).skill;
    if (!skill) continue;
    const list = skillsByEmployee.get(row.employee_id) ?? [];
    list.push(skill.name);
    skillsByEmployee.set(row.employee_id, list);
  }
  const rows = employees
    .filter((e) => !activeOnly || ["active", "onboarding"].includes(e.status))
    .map((e) => ({
      id: e.id,
      name: e.profile?.preferred_name || e.profile?.full_name || "(no name)",
      full_name: e.profile?.full_name,
      status: e.status,
      employment_type: e.employment_type,
      role: e.classification?.name ?? null,
      skills: skillsByEmployee.get(e.id) ?? [],
      email: e.profile?.email ?? null,
      mobile: e.profile?.mobile ?? null,
    }));
  return ok({ count: rows.length, employees: rows }, `Loaded ${rows.length} crew`);
}

async function toolAvailability(input: Record<string, unknown>): Promise<ToolOutcome> {
  const fromDay = String(input.from_day ?? "");
  const toDay = String(input.to_day ?? fromDay);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDay) || !/^\d{4}-\d{2}-\d{2}$/.test(toDay)) {
    return fail("from_day/to_day must be YYYY-MM-DD");
  }
  const startIso = awstDateTimeToUtc(fromDay, 0, 0);
  const endIso = shiftIsoByDays(awstDateTimeToUtc(toDay, 0, 0), 1);

  const [crew, avail, shifts] = await Promise.all([
    listScheduleEmployees(),
    listAvailabilityInRange(startIso, endIso),
    listShiftsInRange(startIso, endIso),
  ]);

  const result = crew.map((c) => {
    const name = c.profile?.preferred_name || c.profile?.full_name || "(no name)";
    const rostered = shifts
      .filter(
        (s) => s.assigned_employee_id === c.id && s.confirm_status !== "cancelled",
      )
      .map((s) => ({
        shift_id: s.id,
        event: s.event?.name ?? null,
        when: `${formatAwstDate(s.start_at)} ${formatAwstTime(s.start_at)}–${formatAwstTime(s.end_at)}`,
      }));
    const unavailable = avail
      .filter((a) => a.employee_id === c.id && a.kind === "unavailable")
      .map((a) => ({
        from: `${formatAwstDate(a.start_at)} ${formatAwstTime(a.start_at)}`,
        to: `${formatAwstDate(a.end_at)} ${formatAwstTime(a.end_at)}`,
      }));
    return {
      employee: name,
      role: c.classification?.name ?? null,
      free: rostered.length === 0 && unavailable.length === 0,
      rostered,
      unavailable,
    };
  });

  return ok(
    {
      window: { from: fromDay, to: toDay, timezone: "AWST" },
      free_count: result.filter((r) => r.free).length,
      crew: result,
    },
    "Checked availability",
  );
}

async function toolRateCard(): Promise<ToolOutcome> {
  const roles = await listRoles();
  const bands = (r: RoleRates) => ({
    weekday: r.charge_rate_ordinary,
    saturday: r.charge_rate_saturday,
    sunday: r.charge_rate_sunday,
    public_holiday: r.charge_rate_public_holiday,
  });
  const rows = roles
    .filter((r) => r.active)
    .map((r) => ({
      name: r.name,
      description: r.description,
      charge_rates_ex_gst: bands(r),
      rates_missing: Object.entries(bands(r))
        .filter(([, v]) => v == null)
        .map(([k]) => k),
    }));
  return ok(
    {
      note: "Client charge rates $/hr ex GST, per time band. Rates listed null are not configured — don't quote those bands without a rate_override.",
      roles: rows,
    },
    "Loaded rate card",
  );
}

async function toolTimesheetSummary(input: Record<string, unknown>): Promise<ToolOutcome> {
  const periodId = typeof input.pay_period_id === "string" ? input.pay_period_id : null;
  const eventId = typeof input.event_id === "string" ? input.event_id : null;

  if (eventId) {
    const labour = await getEventLabour(eventId);
    const h = (m: number) => Math.round((m / 60) * 100) / 100;
    return ok(
      {
        event_id: eventId,
        hours: {
          total: h(labour.actualMinutes),
          ordinary: h(labour.ordinary),
          overtime: h(labour.overtime),
          saturday: h(labour.saturday),
          sunday: h(labour.sunday),
          public_holiday: h(labour.publicHoliday),
        },
        timesheets: labour.timesheetCount,
        approved: labour.approvedCount,
      },
      "Summarised event labour",
    );
  }

  if (!periodId) {
    const periods = await listPayPeriods();
    return ok(
      {
        note: "Pass one of these ids as pay_period_id.",
        pay_periods: periods.slice(0, 6),
      },
      "Listed pay periods",
    );
  }

  const [sheets, missing] = await Promise.all([
    listTimesheetsForPeriod(periodId),
    listMissingClockOuts(),
  ]);
  const byStatus: Record<string, number> = {};
  let worked = 0;
  for (const t of sheets) {
    byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
    worked += t.worked_minutes;
  }
  return ok(
    {
      pay_period_id: periodId,
      timesheets: sheets.length,
      by_status: byStatus,
      total_worked_hours: Math.round((worked / 60) * 100) / 100,
      missing_clock_outs: missing.length,
    },
    "Summarised timesheets",
  );
}

// ------------------------------------------------------------- mutations

async function toolCreateEvent(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const eventInput: EventInput = {
    name: String(input.name ?? "").trim(),
    clientName: (input.client_name as string) || undefined,
    venueName: (input.venue_name as string) || undefined,
    address: (input.address as string) || undefined,
    startDate: (input.start_date as string) || undefined,
    endDate: (input.end_date as string) || undefined,
    bumpInAt: input.bump_in_at
      ? new Date(awstDateTimeToUtc(...splitLocal(String(input.bump_in_at)))).toISOString()
      : undefined,
    bumpOutAt: input.bump_out_at
      ? new Date(awstDateTimeToUtc(...splitLocal(String(input.bump_out_at)))).toISOString()
      : undefined,
    jobNumber: (input.job_number as string) || undefined,
    notes: (input.notes as string) || undefined,
    status: (input.status as EventInput["status"]) || undefined,
  };
  const res = await createEvent(eventInput);
  if (res.error || !res.id) return fail(res.error ?? "Create failed");
  await logAgentAction(ctx.user.id, {
    entityType: "event",
    entityId: res.id,
    action: "EVENT_CREATED",
    after: { name: eventInput.name, client: eventInput.clientName ?? null },
  });
  return ok(
    { ok: true, event_id: res.id, link: `/admin/events/${res.id}` },
    `Created "${eventInput.name}"`,
  );
}

function splitLocal(local: string): [string, number, number] {
  const [day, time] = local.split("T");
  const [hh, mm] = (time ?? "00:00").split(":").map(Number);
  return [day, hh || 0, mm || 0];
}

async function toolUpdateEvent(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const eventId = String(input.event_id ?? "");
  if (!eventId) return fail("event_id is required");
  const current = await getEvent(eventId);
  if (!current) return fail("Event not found");

  const merged: EventInput = {
    name: (input.name as string) ?? current.name,
    clientName: (input.client_name as string) ?? current.client_name ?? undefined,
    venueName: (input.venue_name as string) ?? current.venue_name ?? undefined,
    address: (input.address as string) ?? current.address ?? undefined,
    startDate: (input.start_date as string) ?? current.start_date ?? undefined,
    endDate: (input.end_date as string) ?? current.end_date ?? undefined,
    bumpInAt: input.bump_in_at
      ? new Date(awstDateTimeToUtc(...splitLocal(String(input.bump_in_at)))).toISOString()
      : current.bump_in_at ?? undefined,
    bumpOutAt: input.bump_out_at
      ? new Date(awstDateTimeToUtc(...splitLocal(String(input.bump_out_at)))).toISOString()
      : current.bump_out_at ?? undefined,
    projectManagerId: current.project_manager_id ?? undefined,
    siteLeadId: current.site_lead_id ?? undefined,
    jobNumber: (input.job_number as string) ?? current.job_number ?? undefined,
    notes: (input.notes as string) ?? current.notes ?? undefined,
    status: (input.status as EventInput["status"]) ?? undefined,
  };
  const res = await updateEvent(eventId, merged);
  if (res.error) return fail(res.error);
  await logAgentAction(ctx.user.id, {
    entityType: "event",
    entityId: eventId,
    action: "EVENT_UPDATED",
    before: { name: current.name, status: current.status },
    after: { changed: Object.keys(input).filter((k) => k !== "event_id") },
  });
  return ok(
    { ok: true, event_id: eventId, link: `/admin/events/${eventId}` },
    `Updated "${current.name}"`,
  );
}

type Resolvers = {
  classificationByName: Map<string, { id: string; name: string }>;
  employees: { id: string; names: (string | null)[] }[];
  employeeRows: Awaited<ReturnType<typeof listEmployees>>;
};

async function loadResolvers(): Promise<Resolvers> {
  const [classifications, employees] = await Promise.all([
    listClassifications(),
    listEmployees(),
  ]);
  return {
    classificationByName: new Map(
      classifications.map((c) => [c.name.trim().toLowerCase(), c]),
    ),
    employees: employees.map((e) => ({
      id: e.id,
      names: [e.profile?.preferred_name ?? null, e.profile?.full_name ?? null],
    })),
    employeeRows: employees,
  };
}

function resolveEmployee(
  resolvers: Resolvers,
  name: string,
): { id?: string; error?: string } {
  const m = matchByName(resolvers.employeeRows, name, (e) => [
    e.profile?.preferred_name,
    e.profile?.full_name,
  ]);
  if (m.error) return { error: m.error };
  return { id: m.row!.id };
}

async function toolCreateShifts(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const eventId = String(input.event_id ?? "");
  const shifts = Array.isArray(input.shifts) ? input.shifts : [];
  if (!eventId || !shifts.length) return fail("event_id and shifts are required");
  if (shifts.length > 60) return fail("Max 60 shifts per call");

  const resolvers = await loadResolvers();
  const created: { id: string; when: string }[] = [];
  const errors: string[] = [];

  for (let i = 0; i < shifts.length; i++) {
    const s = shifts[i] as Record<string, unknown>;
    let classificationId: string | undefined;
    if (typeof s.classification_name === "string" && s.classification_name.trim()) {
      const c = resolvers.classificationByName.get(
        s.classification_name.trim().toLowerCase(),
      );
      if (!c) {
        errors.push(`#${i + 1}: unknown role "${s.classification_name}"`);
        continue;
      }
      classificationId = c.id;
    }
    let assignedEmployeeId: string | undefined;
    if (typeof s.employee_name === "string" && s.employee_name.trim()) {
      const e = resolveEmployee(resolvers, s.employee_name);
      if (e.error) {
        errors.push(`#${i + 1}: ${e.error}`);
        continue;
      }
      assignedEmployeeId = e.id;
    }
    const res = await createShift({
      eventId,
      startLocal: String(s.start_local ?? ""),
      endLocal: String(s.end_local ?? ""),
      classificationId,
      assignedEmployeeId,
      breakMinutes: typeof s.break_minutes === "number" ? s.break_minutes : undefined,
      location: (s.location as string) || undefined,
      reportTo: (s.report_to as string) || undefined,
      notes: (s.notes as string) || undefined,
    });
    if (res.error || !res.id) errors.push(`#${i + 1}: ${res.error ?? "failed"}`);
    else created.push({ id: res.id, when: String(s.start_local) });
  }

  if (created.length) {
    await logAgentAction(ctx.user.id, {
      entityType: "event",
      entityId: eventId,
      action: "SHIFTS_CREATED",
      after: { count: created.length, shift_ids: created.map((c) => c.id) },
    });
  }
  const summary = `Created ${created.length}/${shifts.length} shifts`;
  return {
    content: JSON.stringify({
      created,
      errors,
      note: created.length
        ? "Shifts are DRAFTS — crew can't see them until publish_shifts."
        : "Nothing created.",
    }),
    isError: created.length === 0,
    summary,
  };
}

async function toolUpdateShift(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const shiftId = String(input.shift_id ?? "");
  if (!shiftId) return fail("shift_id is required");

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("shifts")
    .select(
      "id, event_id, start_at, end_at, break_minutes, location, report_to, notes, classification_id, assigned_employee_id, locked",
    )
    .eq("id", shiftId)
    .maybeSingle();
  if (!current) return fail("Shift not found");

  const onlyDayMove =
    typeof input.target_day === "string" &&
    !input.start_local &&
    !input.end_local &&
    !input.classification_name &&
    input.break_minutes === undefined &&
    input.location === undefined &&
    input.report_to === undefined &&
    input.notes === undefined;

  if (onlyDayMove) {
    const res = await moveShift(shiftId, String(input.target_day));
    if (res.error) return fail(res.error);
  } else {
    let classificationId = current.classification_id ?? undefined;
    if (typeof input.classification_name === "string" && input.classification_name.trim()) {
      const resolvers = await loadResolvers();
      const c = resolvers.classificationByName.get(
        input.classification_name.trim().toLowerCase(),
      );
      if (!c) return fail(`Unknown role "${input.classification_name}"`);
      classificationId = c.id;
    }
    let startLocal = (input.start_local as string) ?? isoToAwstLocalInput(current.start_at);
    let endLocal = (input.end_local as string) ?? isoToAwstLocalInput(current.end_at);
    if (typeof input.target_day === "string") {
      startLocal = `${input.target_day}T${startLocal.split("T")[1]}`;
      endLocal = `${input.target_day}T${endLocal.split("T")[1]}`;
    }
    const res = await updateShift(shiftId, {
      // Unscheduled shifts can have no event; "" round-trips as null.
      eventId: current.event_id ?? "",
      startLocal,
      endLocal,
      classificationId,
      assignedEmployeeId: current.assigned_employee_id ?? undefined,
      breakMinutes:
        typeof input.break_minutes === "number"
          ? input.break_minutes
          : current.break_minutes,
      location: (input.location as string) ?? current.location ?? undefined,
      reportTo: (input.report_to as string) ?? current.report_to ?? undefined,
      notes: (input.notes as string) ?? current.notes ?? undefined,
    });
    if (res.error) return fail(res.error);
  }

  await logAgentAction(ctx.user.id, {
    entityType: "shift",
    entityId: shiftId,
    action: "SHIFT_UPDATED",
    after: { changed: Object.keys(input).filter((k) => k !== "shift_id") },
  });
  return ok({ ok: true, shift_id: shiftId }, "Shift updated");
}

async function toolAssignEmployee(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const shiftId = String(input.shift_id ?? "");
  if (!shiftId) return fail("shift_id is required");

  let employeeId: string | null = null;
  let label = "unassigned";
  if (typeof input.employee_name === "string" && input.employee_name.trim()) {
    const resolvers = await loadResolvers();
    const e = resolveEmployee(resolvers, input.employee_name);
    if (e.error) return fail(e.error);
    employeeId = e.id!;
    label = input.employee_name.trim();
  }
  const res = await assignEmployee(shiftId, employeeId);
  if (res.error) return fail(res.error);
  await logAgentAction(ctx.user.id, {
    entityType: "shift",
    entityId: shiftId,
    action: employeeId ? "SHIFT_ASSIGNED" : "SHIFT_UNASSIGNED",
    after: { employee: label },
  });
  return ok(
    { ok: true, shift_id: shiftId, assigned_to: employeeId ? label : null },
    employeeId ? `Assigned ${label}` : "Unassigned",
  );
}

async function toolPublishShifts(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const ids = Array.isArray(input.shift_ids)
    ? input.shift_ids.filter((x): x is string => typeof x === "string")
    : [];
  if (!ids.length) return fail("shift_ids is required");
  const res = await publishShifts(ids);
  if (res.error) return fail(res.error);
  await logAgentAction(ctx.user.id, {
    entityType: "shift",
    action: "SHIFTS_PUBLISHED",
    after: { requested: ids.length, published: res.count ?? 0 },
  });
  return ok(
    {
      ok: true,
      published: res.count ?? 0,
      requested: ids.length,
      note: "Crew have been notified and can now accept/decline.",
    },
    `Published ${res.count ?? 0} shifts`,
  );
}

async function toolDraftQuote(input: Record<string, unknown>): Promise<ToolOutcome> {
  const roles = await listRoles();
  const map = new Map(
    roles.map((r) => [r.name.trim().toLowerCase(), { ...r, name: r.name }]),
  );
  const result = draftQuote(input as unknown as QuoteInput, map);
  return ok(
    JSON.stringify({
      quote_markdown: result.markdown,
      totals: result.totals,
      warnings: result.warnings,
    }),
    "Quote drafted",
  );
}

async function toolEmailAdmins(
  input: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<ToolOutcome> {
  const settings = await getAgentSettings();
  if (!settings.emailAdminsEnabled) {
    return fail(
      "The 'Kyro may email admins' setting is OFF. Tell the admin they can enable it under Settings → Kyro.",
      "Emails are off",
    );
  }
  if (!isEmailConfigured()) {
    return fail("Email isn't configured on this deployment (RESEND_API_KEY missing).");
  }
  const subject = String(input.subject ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (!subject || !body) return fail("subject and body are required");

  const supabase = await createClient();
  const { data } = await supabase
    .from("role_assignments")
    .select("user_id, profile:profiles!role_assignments_user_id_fkey(email, full_name)")
    .in("role", ["super_admin", "admin"]);
  const emails = Array.from(
    new Set(
      (data ?? [])
        .map(
          (r) =>
            (r as unknown as { profile: { email: string | null } | null }).profile
              ?.email ?? null,
        )
        .filter((e): e is string => !!e),
    ),
  );
  if (!emails.length) return fail("No admin email addresses found");

  let sent = 0;
  const failures: string[] = [];
  for (const to of emails) {
    const res = await sendEmail({
      to,
      subject: `[Kyro] ${subject}`,
      text: `${body}\n\n— Kyro, on behalf of ${ctx.user.fullName ?? "an admin"} · Assemble`,
    });
    if (res.ok) sent++;
    else failures.push(`${to}: ${res.error}`);
  }
  await logAgentAction(ctx.user.id, {
    entityType: "email",
    action: "EMAIL_ADMINS",
    after: { subject, recipients: emails.length, sent },
  });
  return ok(
    { ok: sent > 0, sent, of: emails.length, failures },
    `Emailed ${sent}/${emails.length} admins`,
  );
}
