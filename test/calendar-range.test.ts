import { describe, expect, it } from "vitest";
import { addDays, civilFromDate, civilFromKey, civilKey } from "../shared/civil.ts";
import { rangeStartFor } from "../src/calendarRange.ts";

const shown = (focusKey: string, dayCount: number) => {
    const start = rangeStartFor(civilFromKey(focusKey)!, dayCount);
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
