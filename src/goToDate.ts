import { addDays, addMonths, addYears, civilFromDate, civilKey, weekday, type Civil } from "../shared/civil.ts";
import { formatTime } from "../shared/format.ts";
import { parseFinishBy } from "./finishBy.ts";

/** A day the calendar should show, and the hour to scroll to if one was typed. */
export interface GoTo {
    /** YYYY-MM-DD in the user's zone. */
    day: string;
    /** HH:MM, or null when no time was typed. */
    time: string | null;
}

export interface GoToOptions {
    now?: Date;
    timeZone: string;
    dateFormat?: "MDY" | "DMY";
}

const WEEKDAYS: Record<string, number> = {
    sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tues: 2, tue: 2, wednesday: 3, weds: 3, wed: 3,
    thursday: 4, thurs: 4, thur: 4, thu: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};

const MONTHS: Record<string, number> = {
    january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6,
    july: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9, october: 10, oct: 10,
    november: 11, nov: 11, december: 12, dec: 12,
};

/** Fixed-date holidays: [month, day]. Thanksgiving moves, so it's worked out below. */
const HOLIDAYS: Record<string, [number, number]> = {
    christmas: [12, 25], xmas: [12, 25], "christmas eve": [12, 24],
    "new year's eve": [12, 31], "new years eve": [12, 31], nye: [12, 31],
    "new year's": [1, 1], "new years": [1, 1], "new year's day": [1, 1], "new years day": [1, 1], "new year": [1, 1],
    halloween: [10, 31], "valentine's": [2, 14], valentines: [2, 14], "valentine's day": [2, 14], "valentines day": [2, 14],
    "independence day": [7, 4], "july 4th": [7, 4], "4th of july": [7, 4], "fourth of july": [7, 4],
};

/**
 * Words typed into the calendar's "Go to" box, read as a day to show. Forward phrases
 * ("fri", "next tuesday", "dec 25", "in 2 weeks", "jan 3 2027", "fri 3pm") go through
 * the same quick-add parser the task editor uses, so both read words alike. On top of
 * that the calendar understands looking back ("last monday", "3 days ago", "last week"),
 * a bare month ("march", "march 2027" = its 1st) and a few holidays. A holiday or month
 * with no year means the next one to come around, like "dec 25" does.
 *
 * Returns null for anything that isn't entirely a date, so a typo never moves the view.
 */
export function parseGoToDate(text: string, opts: GoToOptions): GoTo | null {
    const now = opts.now ?? new Date();
    const today = civilFromDate(now, opts.timeZone);
    const raw = text.trim().toLowerCase().replace(/\s+/g, " ").replace(/^(?:go to|goto|jump to|show) /, "");
    if (!raw) return null;

    const own = backwardOrNamed(raw, today);
    if (own) return { day: civilKey(own), time: null };

    const due = parseFinishBy(raw, { now, timeZone: opts.timeZone, dateFormat: opts.dateFormat });
    return due ? { day: due.date, time: due.time } : null;
}

function backwardOrNamed(raw: string, today: Civil): Civil | null {
    let m: RegExpMatchArray | null;

    // "last monday": the most recent one before today (a week ago if today is Monday).
    if ((m = raw.match(/^(?:last|previous|past) ([a-z]+)$/)) && m[1] in WEEKDAYS) {
        const back = (weekday(today) - WEEKDAYS[m[1]] + 7) % 7 || 7;
        return addDays(today, -back);
    }
    // "last week" / "last month" / "last year": the same day, one unit back.
    if ((m = raw.match(/^(?:last|previous) (week|month|year)$/))) return shift(today, m[1], -1);

    // "3 days ago", "a week ago", "2 months back".
    if ((m = raw.match(/^(\d+|an?|one) (day|week|month|year)s? (?:ago|back|earlier)$/))) {
        const n = /^(an?|one)$/.test(m[1]) ? 1 : Number(m[1]);
        return shift(today, m[2], -n);
    }

    // Holidays, with an optional year: "christmas", "christmas 2027", "thanksgiving".
    if ((m = raw.match(/^(.+?)(?: (\d{4}))?$/))) {
        const name = m[1].replace(/’/g, "'");
        const year = m[2] ? Number(m[2]) : null;
        if (name === "thanksgiving") {
            const on = (y: number) => thanksgiving(y);
            return year ? on(year) : notPast(on(today.y), today) ?? on(today.y + 1);
        }
        const fixed = HOLIDAYS[name];
        if (fixed) {
            const on = (y: number): Civil => ({ y, m: fixed[0], d: fixed[1] });
            return year ? on(year) : notPast(on(today.y), today) ?? on(today.y + 1);
        }
    }

    // A bare month, "march" or "march 2027": its 1st (this month's if it's this month).
    if ((m = raw.match(/^([a-z]+)\.?(?: (\d{4}))?$/)) && m[1] in MONTHS) {
        const month = MONTHS[m[1]];
        if (m[2]) return { y: Number(m[2]), m: month, d: 1 };
        if (month === today.m) return today;
        return { y: month > today.m ? today.y : today.y + 1, m: month, d: 1 };
    }
    return null;
}

function shift(c: Civil, unit: string, n: number): Civil {
    return unit === "day" ? addDays(c, n) : unit === "week" ? addDays(c, 7 * n) : unit === "month" ? addMonths(c, n) : addYears(c, n);
}

function notPast(c: Civil, today: Civil): Civil | null {
    return civilKey(c) >= civilKey(today) ? c : null;
}

/** US Thanksgiving: the fourth Thursday of November. */
function thanksgiving(y: number): Civil {
    const first = weekday({ y, m: 11, d: 1 });
    return { y, m: 11, d: 1 + ((4 - first + 7) % 7) + 21 };
}

/** "Fri, Dec 11", with the year when it isn't this one and the time if one was typed. */
export function goToLabel(goTo: GoTo, today: Civil): string {
    const [y, m, d] = goTo.day.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    const label = date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: y === today.y ? undefined : "numeric",
        timeZone: "UTC",
    });
    return goTo.time ? `${label}, ${formatTime(goTo.time)}` : label;
}

/** How far down to scroll the hour grid for a typed time: that hour near the top, one hour of context above. */
export function scrollTopFor(time: string | null | undefined, hourPx: number): number | null {
    const hour = time ? Number(time.slice(0, 2)) : NaN;
    return Number.isNaN(hour) ? null : Math.max(0, hour - 1) * hourPx;
}
