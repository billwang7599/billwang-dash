import { addDays, weekday, type Civil } from "../shared/civil.ts";
import type { WeekStart } from "../shared/types.ts";

/** Columns shown before the focused day in a rolling range: one day of the past, the rest ahead. */
export const DAYS_BEFORE_FOCUS = 1;

const FIRST_WEEKDAY: Record<Exclude<WeekStart, "rolling">, number> = { sunday: 0, monday: 1 };

/**
 * The first day the calendar shows.
 *
 * By default a rolling range: the focused day (today, unless you paged or jumped)
 * sits second in Week and in the middle of 3 days, so yesterday stays in view and
 * the rest is what's ahead. With `weekStart` set to Monday or Sunday, Week instead
 * shows the fixed calendar week containing the focused day; 3 days always rolls.
 * A single day is just the focused day.
 */
export function rangeStartFor(focus: Civil, dayCount: number, weekStart: WeekStart = "rolling"): Civil {
    if (dayCount === 1) return focus;
    if (dayCount === 7 && weekStart !== "rolling") {
        const back = (weekday(focus) - FIRST_WEEKDAY[weekStart] + 7) % 7;
        return addDays(focus, -back);
    }
    return addDays(focus, -DAYS_BEFORE_FOCUS);
}
