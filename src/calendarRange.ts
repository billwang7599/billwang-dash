import { addDays, type Civil } from "../shared/civil.ts";

/** Columns shown before the focused day: one day of the past, the rest ahead. */
export const DAYS_BEFORE_FOCUS = 1;

/**
 * The first day the calendar shows. A rolling range rather than a Monday week:
 * the focused day (today, unless you paged or jumped) sits second in Week and
 * in the middle of 3 days, so yesterday stays in view and the rest is what's
 * ahead. A single day is just the focused day.
 */
export function rangeStartFor(focus: Civil, dayCount: number): Civil {
    return dayCount > 1 ? addDays(focus, -DAYS_BEFORE_FOCUS) : focus;
}

