// Kyro's tool definitions. ORDER AND CONTENT MUST STAY BYTE-STABLE per mode —
// the tool array is part of the cached prompt prefix; churn here invalidates
// the Anthropic prompt cache on every request.

import type Anthropic from "@anthropic-ai/sdk";

const TIME_BAND = {
  type: "string",
  enum: ["weekday", "saturday", "sunday", "public_holiday"],
} as const;

const LOCAL_DATETIME = {
  type: "string",
  pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$",
  description: "AWST wall-clock datetime, YYYY-MM-DDTHH:MM",
} as const;

const DAY_KEY = {
  type: "string",
  pattern: "^\\d{4}-\\d{2}-\\d{2}$",
  description: "AWST calendar day, YYYY-MM-DD",
} as const;

export const TOOL_DEFS: Anthropic.Tool[] = [
  {
    name: "get_today_context",
    description:
      "Today's AWST date plus an operational snapshot: events in the next 14 days, unfilled shifts in the next 7 days, pending timesheets and missing clock-outs. Call this first whenever the user asks anything time-relative ('this week', 'tomorrow', 'what's on').",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "search_events",
    description:
      "Find events by free-text query (matches name, client, venue, job number), status and/or date overlap. Returns id, name, client, venue, status, dates. ALWAYS use this before create_event (duplicate check) or before referencing an event you don't have the id for.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Free-text match, case-insensitive" },
        status: {
          type: "string",
          enum: [
            "draft",
            "planning",
            "roster_in_progress",
            "published",
            "live",
            "completed",
            "archived",
          ],
        },
        from_date: { ...DAY_KEY, description: "Only events ending on/after this AWST day" },
        to_date: { ...DAY_KEY, description: "Only events starting on/before this AWST day" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_event",
    description:
      "Full detail for one event: fields, status, PM/site lead, chat room, plus every shift (id, AWST times, role, assignee, confirm/clock status, location). Use before updating an event or building on its roster.",
    input_schema: {
      type: "object",
      properties: {
        event_id: { type: "string", description: "events.id uuid" },
      },
      required: ["event_id"],
      additionalProperties: false,
    },
  },
  {
    name: "create_event",
    description:
      "Create a new event (status defaults to draft). CONFIRMATION RULE: restate the parsed details and get an explicit yes from the admin first; only then call with confirm: true. Dates are AWST day keys; bump-in/out are AWST datetimes.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        client_name: { type: "string" },
        venue_name: { type: "string" },
        address: { type: "string" },
        start_date: DAY_KEY,
        end_date: DAY_KEY,
        bump_in_at: LOCAL_DATETIME,
        bump_out_at: LOCAL_DATETIME,
        job_number: { type: "string" },
        notes: { type: "string" },
        status: {
          type: "string",
          enum: ["draft", "planning", "roster_in_progress"],
          description: "Defaults to draft",
        },
        confirm: {
          type: "boolean",
          description: "Must be true, and only after the admin explicitly confirmed",
        },
      },
      required: ["name", "confirm"],
      additionalProperties: false,
    },
  },
  {
    name: "update_event",
    description:
      "Update fields and/or status of an existing event. Only pass the fields that change — everything else is preserved. Get the id from search_events/get_event first.",
    input_schema: {
      type: "object",
      properties: {
        event_id: { type: "string" },
        name: { type: "string" },
        client_name: { type: "string" },
        venue_name: { type: "string" },
        address: { type: "string" },
        start_date: DAY_KEY,
        end_date: DAY_KEY,
        bump_in_at: LOCAL_DATETIME,
        bump_out_at: LOCAL_DATETIME,
        job_number: { type: "string" },
        notes: { type: "string" },
        status: {
          type: "string",
          enum: [
            "draft",
            "planning",
            "roster_in_progress",
            "published",
            "live",
            "completed",
            "archived",
          ],
        },
      },
      required: ["event_id"],
      additionalProperties: false,
    },
  },
  {
    name: "create_shifts",
    description:
      "Bulk-create DRAFT shifts for an event — one call for the whole roster, not one per shift. Crew won't see them until publish_shifts. classification_name must match a role from get_rate_card/list_employees; employee names must match list_employees. CONFIRMATION RULE: restate the roster table and get an explicit yes first; only then call with confirm: true.",
    input_schema: {
      type: "object",
      properties: {
        event_id: { type: "string" },
        shifts: {
          type: "array",
          minItems: 1,
          maxItems: 60,
          items: {
            type: "object",
            properties: {
              start_local: LOCAL_DATETIME,
              end_local: LOCAL_DATETIME,
              classification_name: {
                type: "string",
                description: "Role name, e.g. 'General Crew' — resolved case-insensitively",
              },
              employee_name: {
                type: "string",
                description: "Assignee full/preferred name; omit to leave the shift open",
              },
              break_minutes: { type: "integer", minimum: 0, maximum: 480 },
              location: { type: "string" },
              report_to: { type: "string" },
              notes: { type: "string" },
            },
            required: ["start_local", "end_local"],
            additionalProperties: false,
          },
        },
        confirm: {
          type: "boolean",
          description: "Must be true, and only after the admin explicitly confirmed",
        },
      },
      required: ["event_id", "shifts", "confirm"],
      additionalProperties: false,
    },
  },
  {
    name: "update_shift",
    description:
      "Edit one shift: times, role, break, location, report-to, notes — or move it to another AWST day preserving wall-clock times (target_day). Only pass what changes. Locked shifts are rejected.",
    input_schema: {
      type: "object",
      properties: {
        shift_id: { type: "string" },
        start_local: LOCAL_DATETIME,
        end_local: LOCAL_DATETIME,
        target_day: { ...DAY_KEY, description: "Move to this day, keeping wall-clock times" },
        classification_name: { type: "string" },
        break_minutes: { type: "integer", minimum: 0, maximum: 480 },
        location: { type: "string" },
        report_to: { type: "string" },
        notes: { type: "string" },
      },
      required: ["shift_id"],
      additionalProperties: false,
    },
  },
  {
    name: "assign_employee",
    description:
      "Assign a crew member to a shift (also auto-adds them to the event chat) or unassign by passing employee_name: null. Check check_crew_availability for conflicts first when rostering.",
    input_schema: {
      type: "object",
      properties: {
        shift_id: { type: "string" },
        employee_name: {
          type: ["string", "null"],
          description: "Full/preferred name from list_employees, or null to unassign",
        },
      },
      required: ["shift_id", "employee_name"],
      additionalProperties: false,
    },
  },
  {
    name: "publish_shifts",
    description:
      "Publish draft shifts — crew get notified and can accept/decline. Consequential and visible to crew. CONFIRMATION RULE: state how many shifts across which days, get an explicit yes, then call with confirm: true. Already-accepted/declined shifts are never clobbered.",
    input_schema: {
      type: "object",
      properties: {
        shift_ids: {
          type: "array",
          minItems: 1,
          maxItems: 200,
          items: { type: "string" },
        },
        confirm: {
          type: "boolean",
          description: "Must be true, and only after the admin explicitly confirmed",
        },
      },
      required: ["shift_ids", "confirm"],
      additionalProperties: false,
    },
  },
  {
    name: "list_employees",
    description:
      "The crew roster: name, status (active/onboarding/inactive/archived), employment type, role/classification, skills, contact. Use to resolve employee names for assignment and to answer 'who do we have' questions.",
    input_schema: {
      type: "object",
      properties: {
        active_only: {
          type: "boolean",
          description: "Default true — only active/onboarding crew",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "check_crew_availability",
    description:
      "For an AWST window: who is already rostered (with shift/event), who has marked themselves unavailable, and who looks free. Use before assigning crew or answering 'who can work Saturday'.",
    input_schema: {
      type: "object",
      properties: {
        from_day: DAY_KEY,
        to_day: { ...DAY_KEY, description: "Inclusive end day; same as from_day for one day" },
      },
      required: ["from_day", "to_day"],
      additionalProperties: false,
    },
  },
  {
    name: "get_rate_card",
    description:
      "The live client charge rates per role × time band (weekday/saturday/sunday/public_holiday), ex GST — the ONLY source of rates for quoting. Flags roles with unconfigured rates. Never quote from memory.",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "draft_quote",
    description:
      "Compute a client quote: crew lines (role × time band × hours × crew count, rates auto-filled from the rate card unless rate_override is given) plus an optional management fee. Returns a formatted markdown quote with subtotal ex GST, 10% GST, total inc GST, deposit and validity. Call get_rate_card first so role names resolve.",
    input_schema: {
      type: "object",
      properties: {
        client_name: { type: "string" },
        event_name: { type: "string" },
        event_dates: { type: "string", description: "Human-readable, e.g. '12–14 Jul 2026'" },
        lines: {
          type: "array",
          minItems: 1,
          maxItems: 40,
          items: {
            type: "object",
            properties: {
              classification_name: { type: "string" },
              time_band: TIME_BAND,
              hours: { type: "number", exclusiveMinimum: 0, maximum: 24 },
              crew_count: { type: "integer", minimum: 1, maximum: 200 },
              rate_override: {
                type: "number",
                exclusiveMinimum: 0,
                description: "Client-negotiated $/hr, ex GST — only when the admin says so",
              },
              description: { type: "string", description: "Optional custom line label" },
            },
            required: ["classification_name", "time_band", "hours"],
            additionalProperties: false,
          },
        },
        management_fee: { type: "number", minimum: 0, description: "Fixed fee ex GST" },
        management_fee_description: { type: "string" },
        deposit_percent: { type: "number", minimum: 0, maximum: 100, description: "Default 25" },
        validity_days: { type: "integer", minimum: 1, maximum: 365, description: "Default 30" },
        notes: { type: "string" },
      },
      required: ["client_name", "event_name", "lines"],
      additionalProperties: false,
    },
  },
  {
    name: "get_timesheet_summary",
    description:
      "Read-only labour rollup. Pass pay_period_id (from its list when omitted) for a fortnight summary by status + hour buckets + missing clock-outs, or event_id for that event's actual logged hours. No approvals happen here.",
    input_schema: {
      type: "object",
      properties: {
        pay_period_id: { type: "string" },
        event_id: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "email_admins",
    description:
      "Email every super-admin/admin (e.g. a confirmation summary of actions taken). Hard-gated on the 'Kyro may email admins' setting — if it's off this tool refuses. CONFIRMATION RULE: show the subject + body, get an explicit yes, then call with confirm: true.",
    input_schema: {
      type: "object",
      properties: {
        subject: { type: "string", maxLength: 150 },
        body: { type: "string", maxLength: 6000, description: "Plain text (light markdown ok)" },
        confirm: {
          type: "boolean",
          description: "Must be true, and only after the admin explicitly confirmed",
        },
      },
      required: ["subject", "body", "confirm"],
      additionalProperties: false,
    },
  },
];

/** Read-only, money-silent subset for chat-room (scoped) replies. */
export const SCOPED_TOOL_NAMES = new Set(["get_today_context", "get_event"]);

export const SCOPED_TOOL_DEFS: Anthropic.Tool[] = TOOL_DEFS.filter((t) =>
  SCOPED_TOOL_NAMES.has(t.name),
);

/** Tools that mutate state (drive the 'working' character state + chip styling). */
export const MUTATION_TOOLS = new Set([
  "create_event",
  "update_event",
  "create_shifts",
  "update_shift",
  "assign_employee",
  "publish_shifts",
  "email_admins",
]);

/** Human labels for the activity chips. */
export const TOOL_LABELS: Record<string, { running: string; done: string }> = {
  get_today_context: { running: "Checking today's picture…", done: "Checked today's picture" },
  search_events: { running: "Searching events…", done: "Searched events" },
  get_event: { running: "Reading event…", done: "Read event" },
  create_event: { running: "Creating event…", done: "Event created" },
  update_event: { running: "Updating event…", done: "Event updated" },
  create_shifts: { running: "Creating shifts…", done: "Shifts created" },
  update_shift: { running: "Updating shift…", done: "Shift updated" },
  assign_employee: { running: "Assigning crew…", done: "Crew assigned" },
  publish_shifts: { running: "Publishing shifts…", done: "Shifts published" },
  list_employees: { running: "Loading crew list…", done: "Loaded crew list" },
  check_crew_availability: { running: "Checking availability…", done: "Checked availability" },
  get_rate_card: { running: "Loading rate card…", done: "Loaded rate card" },
  draft_quote: { running: "Drafting quote…", done: "Quote drafted" },
  get_timesheet_summary: { running: "Summarising timesheets…", done: "Timesheets summarised" },
  email_admins: { running: "Emailing admins…", done: "Admins emailed" },
};
