import { z } from "zod";
import { eventProblem } from "../shared/events.ts";
import { goalInputSchema } from "../shared/goalInput.ts";
import { habitInputSchema, MAX_NOTE_LENGTH } from "../shared/habits.ts";
import { SHARE_MAX_CONTENT, SHARE_MAX_LIMIT } from "../shared/share.ts";
import { PROJECT_COLORS, WEEK_STARTS } from "../shared/types.ts";

/**
 * Request body shapes for /api. Hono's `c.req.json<T>()` only casts, so a body
 * reaching a typed method was an unchecked claim; these parse it instead.
 *
 * Writes only, deliberately. Rows read back out of the DO are repaired rather
 * than validated — on a read there is nothing useful to do with a rejection,
 * because the bad data is already stored.
 */

const nonEmpty = z.string().trim().min(1, "is required");

const timeZone = z.string().refine((tz) => {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
    } catch {
        return false;
    }
}, "expected an IANA time zone");

// Matches the parser's own output shape; see Recurrence in shared/types.ts.
const recurrence = z.object({
    freq: z.enum(["daily", "weekly", "monthly", "yearly"]),
    interval: z.int().positive(),
    weekdays: z.array(z.int().min(0).max(6)),
    month: z.int().min(1).max(12).nullable(),
    monthDay: z.int().min(1).max(31).nullable(),
    fromCompletion: z.boolean(),
});

const dueDate = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD"),
    time: z
        .string()
        .regex(/^\d{2}:\d{2}$/, "expected HH:MM")
        .nullable(),
    recurrence: recurrence.nullable(),
});

export const importBody = z.object({
    text: nonEmpty.max(100_000),
    timeZone: timeZone.optional(),
    /** Where lines that don't name a #project go. */
    projectId: z.string().min(1).optional(),
});

export const quickAddBody = z.object({
    text: nonEmpty,
    timeZone: timeZone.optional(),
    /** Adds the task as a step toward this goal. */
    goalId: z.string().min(1).optional(),
    /** Where the task goes when the text doesn't name a #project. */
    projectId: z.string().min(1).optional(),
});

/**
 * Every field optional: this is a PATCH, and updateTask distinguishes "absent"
 * from "explicitly null" to decide which columns to touch.
 */
export const taskPatchBody = z.object({
    content: nonEmpty.optional(),
    description: z.string().optional(),
    projectId: z.string().nullable().optional(),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    due: dueDate.nullable().optional(),
    deadline: z.string().nullable().optional(),
    durationMinutes: z.int().positive().nullable().optional(),
    goalId: z.string().min(1).nullable().optional(),
});

export const createProjectBody = z.object({
    name: nonEmpty,
    color: z.string().optional(),
});

export const shareLimitBody = z.object({
    limit: z.int().min(1).max(SHARE_MAX_LIMIT),
});

/** A visitor's new task: plain text, never parsed. */
export const sharedTaskBody = z.object({
    text: z.string().trim().min(1, "is required").max(SHARE_MAX_CONTENT),
});

export const projectColorBody = z.object({
    color: z.enum(PROJECT_COLORS),
});

export const preferencesBody = z.object({
    timeZone: timeZone.optional(),
    dateFormat: z.enum(["MDY", "DMY"]).optional(),
    weekStart: z.enum(WEEK_STARTS).optional(),
    inboxHiddenProjects: z.array(z.string().min(1).max(100)).max(500).optional(),
    inboxHiddenGoals: z.array(z.string().min(1).max(100)).max(500).optional(),
    firstName: z.string().trim().min(1, "is required").max(50).optional(),
    lastName: z.string().trim().min(1, "is required").max(50).optional(),
});

export const calendarToggleBody = z.object({
    enabled: z.boolean(),
});

/** One shape for create and edit; the rules live in shared/habits.ts so the editor applies the same ones. */
export const habitBody = habitInputSchema;

/** The shape rules live in shared/events.ts so the editor applies the same ones. */
export const eventBody = z
    .object({
        title: z.string().max(200),
        description: z.string().max(5000).optional(),
        startDate: z.string(),
        startTime: z.string().nullable(),
        endDate: z.string(),
        endTime: z.string().nullable(),
    })
    .transform((e) => ({ ...e, title: e.title.trim(), description: e.description ?? "" }))
    .superRefine((e, ctx) => {
        const problem = eventProblem(e);
        if (problem) ctx.addIssue({ code: "custom", message: problem });
    });

export const habitCheckinBody = z.object({
    status: z.enum(["done", "skipped"]).nullable(),
    note: z.string().max(MAX_NOTE_LENGTH).optional(),
});

/** One shape for create and edit; the rules live in shared/goals.ts so the editor applies the same ones. */
export const goalBody = goalInputSchema;

export const goalProgressBody = z.object({
    current: z.number().min(0).max(1e9),
});

export const googlePushBody = z.object({
    enabled: z.boolean(),
});

export const pinnedBody = z.object({
    pinned: z.boolean(),
});

const toolCall = z.object({
    id: z.string().min(1).max(200),
    type: z.literal("function"),
    function: z.object({ name: z.string().max(100), arguments: z.string().max(20_000) }),
});

/** Assistant history comes back from the browser, so it is bounded like any other body. */
export const chatBody = z.object({
    messages: z
        .array(
            z.discriminatedUnion("role", [
                z.object({ role: z.literal("user"), content: z.string().max(4000) }),
                z.object({
                    role: z.literal("assistant"),
                    content: z.string().max(20_000).nullable(),
                    tool_calls: z.array(toolCall).max(20).optional(),
                }),
                z.object({ role: z.literal("tool"), tool_call_id: z.string().max(200), content: z.string().max(20_000) }),
            ]),
        )
        .min(1)
        .max(200),
    timeZone: timeZone.optional(),
    approvals: z
        .array(z.object({ toolCallId: z.string().min(1).max(200), approved: z.boolean() }))
        .max(20)
        .optional(),
});
