import { describe, expect, it } from "vitest";
import { addDays, civilFromKey, civilKey } from "../shared/civil.ts";
import { rangeStartFor } from "../src/calendarRange.ts";
import { goToLabel, parseGoToDate, scrollTopFor } from "../src/goToDate.ts";

const TZ = "America/Chicago";
// Thursday 2026-12-03, 10:00 in Chicago.
const NOW = new Date("2026-12-03T16:00:00Z");
const day = (text: string, now = NOW, timeZone = TZ) => parseGoToDate(text, { now, timeZone })?.day ?? null;

describe("calendar go-to date", () => {
    it("reads forward words the way the task editor does", () => {
        expect(day("today")).toBe("2026-12-03");
        expect(day("tomorrow")).toBe("2026-12-04");
        expect(day("fri")).toBe("2026-12-04");
        // Same as the task editor: "next friday" is the coming Friday.
        expect(day("next friday")).toBe("2026-12-04");
        expect(day("next thursday")).toBe("2026-12-10"); // never today
        expect(day("in 2 weeks")).toBe("2026-12-17");
        expect(day("next month")).toBe("2027-01-03");
    });

    it("reads absolute dates with and without a year", () => {
        expect(day("dec 25")).toBe("2026-12-25");
        expect(day("jan 3")).toBe("2027-01-03"); // rolls into next year
        expect(day("jan 3 2027")).toBe("2027-01-03");
        expect(day("march 2 2025")).toBe("2025-03-02"); // explicit past year stays put
        expect(day("2026-02-14")).toBe("2026-02-14");
        expect(day("12/31")).toBe("2026-12-31");
    });

    it("looks back", () => {
        expect(day("yesterday")).toBe("2026-12-02");
        expect(day("last monday")).toBe("2026-11-30");
        expect(day("last thursday")).toBe("2026-11-26"); // today is Thursday: a week back
        expect(day("last fri")).toBe("2026-11-27");
        expect(day("3 days ago")).toBe("2026-11-30");
        expect(day("a week ago")).toBe("2026-11-26");
        expect(day("2 months ago")).toBe("2026-10-03");
        expect(day("last week")).toBe("2026-11-26");
        expect(day("last month")).toBe("2026-11-03");
        expect(day("last year")).toBe("2025-12-03");
    });

    it("crosses month and year boundaries going back", () => {
        // Friday 2027-01-01, 09:00 Chicago.
        const jan1 = new Date("2027-01-01T15:00:00Z");
        expect(day("yesterday", jan1)).toBe("2026-12-31");
        expect(day("last monday", jan1)).toBe("2026-12-28");
        expect(day("10 days ago", jan1)).toBe("2026-12-22");
        // Mar 31 minus a month clamps to the end of February.
        expect(day("last month", new Date("2027-03-31T15:00:00Z"))).toBe("2027-02-28");
    });

    it("knows a bare month and a few holidays", () => {
        expect(day("march")).toBe("2027-03-01");
        expect(day("dec")).toBe("2026-12-03"); // this month: stay on today
        expect(day("march 2028")).toBe("2028-03-01");
        expect(day("christmas")).toBe("2026-12-25");
        expect(day("Christmas 2027")).toBe("2027-12-25");
        expect(day("new year's eve")).toBe("2026-12-31");
        expect(day("new years")).toBe("2027-01-01");
        expect(day("halloween")).toBe("2027-10-31");
        expect(day("thanksgiving")).toBe("2027-11-25"); // 2026's (Nov 26) has passed
        expect(day("thanksgiving 2026")).toBe("2026-11-26");
    });

    it("counts from the user's zone, not UTC", () => {
        // 04:00 UTC on Dec 4 is still Dec 3 in Chicago, but already Dec 4 in Tokyo.
        const late = new Date("2026-12-04T04:00:00Z");
        expect(day("tomorrow", late, "America/Chicago")).toBe("2026-12-04");
        expect(day("tomorrow", late, "Asia/Tokyo")).toBe("2026-12-05");
        expect(day("yesterday", late, "America/Chicago")).toBe("2026-12-02");
        expect(day("yesterday", late, "Asia/Tokyo")).toBe("2026-12-03");
    });

    it("keeps a typed time so the grid can scroll to it", () => {
        expect(parseGoToDate("fri 3pm", { now: NOW, timeZone: TZ })).toEqual({ day: "2026-12-04", time: "15:00" });
        expect(parseGoToDate("dec 25", { now: NOW, timeZone: TZ })).toEqual({ day: "2026-12-25", time: null });
    });

    it("ignores filler and refuses anything that isn't wholly a date", () => {
        expect(day("go to next thursday")).toBe("2026-12-10");
        expect(day("  Dec   25  ")).toBe("2026-12-25");
        expect(day("")).toBeNull();
        expect(day("lunch")).toBeNull();
        expect(day("fri lunch")).toBeNull();
        expect(day("last banana")).toBeNull();
        expect(day("feb 30")).toBeNull();
    });

    it("honours day-first dates", () => {
        expect(parseGoToDate("3/1", { now: NOW, timeZone: TZ, dateFormat: "DMY" })?.day).toBe("2027-01-03");
    });

    it("labels the target, with the year only when it isn't this one", () => {
        const today = { y: 2026, m: 12, d: 3 };
        expect(goToLabel({ day: "2026-12-11", time: null }, today)).toBe("Fri, Dec 11");
        expect(goToLabel({ day: "2027-01-03", time: null }, today)).toBe("Sun, Jan 3, 2027");
        expect(goToLabel({ day: "2026-12-04", time: "15:30" }, today)).toBe("Fri, Dec 4, 3:30pm");
    });
});

describe("going to a typed date", () => {
    const columns = (text: string, dayCount: number) => {
        const focus = civilFromKey(parseGoToDate(text, { now: NOW, timeZone: TZ })!.day)!;
        const start = rangeStartFor(focus, dayCount);
        return Array.from({ length: dayCount }, (_, i) => civilKey(addDays(start, i)));
    };

    it("lands the day second in Week, in the middle of 3 days, alone in Day", () => {
        expect(columns("christmas", 7)).toEqual([
            "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30",
        ]);
        expect(columns("last monday", 3)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
        expect(columns("jan 1", 1)).toEqual(["2027-01-01"]);
    });

    it("scrolls to a typed hour with an hour above it, and leaves the scroll alone otherwise", () => {
        expect(scrollTopFor("15:00", 46)).toBe(14 * 46);
        expect(scrollTopFor("00:30", 46)).toBe(0);
        expect(scrollTopFor(null, 46)).toBeNull();
        expect(scrollTopFor(undefined, 46)).toBeNull();
    });
});
