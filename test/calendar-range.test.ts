import { describe, expect, it } from "vitest";
import { addDays, civilFromDate, civilFromKey, civilKey } from "../shared/civil.ts";
import { rangeStartFor } from "../src/calendarRange.ts";
import type { WeekStart } from "../shared/types.ts";

const shown = (focusKey: string, dayCount: number, weekStart: WeekStart = "rolling") => {
    const start = rangeStartFor(civilFromKey(focusKey)!, dayCount, weekStart);
    return Array.from({ length: dayCount }, (_, i) => civilKey(addDays(start, i)));
};

describe("rangeStartFor", () => {
    it("puts the focused day second in a week, even on a Sunday", () => {
        // 2026-11-29 is a Sunday: a Monday week would have made it the last column.
        expect(shown("2026-11-29", 7)).toEqual([
            "2026-11-28",
            "2026-11-29",
            "2026-11-30",
            "2026-12-01",
            "2026-12-02",
            "2026-12-03",
            "2026-12-04",
        ]);
    });

    it("puts the focused day in the middle of 3 days", () => {
        expect(shown("2026-11-25", 3)).toEqual(["2026-11-24", "2026-11-25", "2026-11-26"]);
    });

    it("leaves the day view on the focused day", () => {
        expect(shown("2026-11-25", 1)).toEqual(["2026-11-25"]);
    });

    it("crosses month and year boundaries", () => {
        expect(shown("2026-12-01", 3)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
        expect(shown("2027-01-01", 7)[0]).toBe("2026-12-31");
        expect(shown("2027-01-01", 7)[6]).toBe("2027-01-06");
        expect(shown("2028-03-01", 3)[0]).toBe("2028-02-29");
    });

    it("pages by whole ranges without drifting off the second column", () => {
        // ← and → move the focus by the range's length; the start follows it.
        const focus = civilFromKey("2026-11-29")!;
        const next = addDays(focus, 7);
        expect(civilKey(rangeStartFor(next, 7))).toBe(civilKey(addDays(rangeStartFor(focus, 7), 7)));
    });

    it("rolls from the user's day, not UTC's", () => {
        // 03:00 UTC on Dec 1 is still Nov 30 evening in Los Angeles, already Dec 1 in Tokyo.
        const now = new Date("2026-12-01T03:00:00Z");
        const la = rangeStartFor(civilFromDate(now, "America/Los_Angeles"), 7);
        const tokyo = rangeStartFor(civilFromDate(now, "Asia/Tokyo"), 7);
        expect(civilKey(la)).toBe("2026-11-29");
        expect(civilKey(tokyo)).toBe("2026-11-30");
    });
});

describe("rangeStartFor with a fixed week", () => {
    // 2026-12-03 is a Thursday; 2026-11-29 a Sunday; 2026-11-30 a Monday.
    it("shows the Monday week containing the focused day", () => {
        expect(shown("2026-12-03", 7, "monday")).toEqual([
            "2026-11-30",
            "2026-12-01",
            "2026-12-02",
            "2026-12-03",
            "2026-12-04",
            "2026-12-05",
            "2026-12-06",
        ]);
    });

    it("shows the Sunday week containing the focused day", () => {
        expect(shown("2026-12-03", 7, "sunday")[0]).toBe("2026-11-29");
        expect(shown("2026-12-03", 7, "sunday")[6]).toBe("2026-12-05");
    });

    it("handles the edge days of each week", () => {
        // Sunday is the last day of a Monday week and the first of a Sunday week.
        expect(shown("2026-11-29", 7, "monday")[0]).toBe("2026-11-23");
        expect(shown("2026-11-29", 7, "sunday")[0]).toBe("2026-11-29");
        // Monday starts its own Monday week and is second in a Sunday week.
        expect(shown("2026-11-30", 7, "monday")[0]).toBe("2026-11-30");
        expect(shown("2026-11-30", 7, "sunday")[0]).toBe("2026-11-29");
        // Saturday ends a Sunday week.
        expect(shown("2026-12-05", 7, "sunday")[6]).toBe("2026-12-05");
    });

    it("crosses month, year and leap-day boundaries", () => {
        // 2027-01-01 is a Friday.
        expect(shown("2027-01-01", 7, "monday")[0]).toBe("2026-12-28");
        expect(shown("2027-01-01", 7, "sunday")[0]).toBe("2026-12-27");
        // 2028-03-01 is a Wednesday; the week reaches back past Feb 29.
        expect(shown("2028-03-01", 7, "monday")[0]).toBe("2028-02-28");
        expect(shown("2028-03-01", 7, "sunday")).toContain("2028-02-29");
    });

    it("keeps 3 days rolling and Day on the focused day", () => {
        expect(shown("2026-12-03", 3, "monday")).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
        expect(shown("2026-12-03", 3, "sunday")).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
        expect(shown("2026-12-03", 1, "monday")).toEqual(["2026-12-03"]);
    });

    it("pages a whole week and lands any day of a week on the same start", () => {
        const focus = civilFromKey("2026-12-03")!;
        expect(civilKey(rangeStartFor(addDays(focus, 7), 7, "monday"))).toBe("2026-12-07");
        expect(civilKey(rangeStartFor(addDays(focus, -7), 7, "monday"))).toBe("2026-11-23");
        for (let i = 0; i < 7; i++) {
            expect(civilKey(rangeStartFor(addDays(civilFromKey("2026-11-30")!, i), 7, "monday"))).toBe("2026-11-30");
        }
    });

    it("picks the week from the user's day, not UTC's", () => {
        // 03:00 UTC Monday Nov 30 is still Sunday evening in Los Angeles.
        const now = new Date("2026-11-30T03:00:00Z");
        expect(civilKey(rangeStartFor(civilFromDate(now, "America/Los_Angeles"), 7, "monday"))).toBe("2026-11-23");
        expect(civilKey(rangeStartFor(civilFromDate(now, "Asia/Tokyo"), 7, "monday"))).toBe("2026-11-30");
    });
});
