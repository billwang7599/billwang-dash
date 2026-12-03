import { useEffect, useId, useRef, useState } from "react";
import { civilFromDate } from "../../shared/civil.ts";
import { goToLabel, parseGoToDate, type GoTo } from "../goToDate.ts";
import { usePopover } from "../usePopover.ts";

interface Props {
    timeZone: string;
    dateFormat: "MDY" | "DMY";
    onGo: (goTo: GoTo) => void;
}

/** Fields, and anything else that takes typing, keep their "g". */
function isTyping(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/**
 * The calendar's "Go to" button: type a day in words ("next fri", "dec 25",
 * "3 days ago", "christmas") and Enter shows it. A live line under the field says
 * where Enter will land, or that the words weren't understood; nothing moves until
 * they are. "g" anywhere on the calendar opens it.
 */
export function GoToDate({ timeZone, dateFormat, onGo }: Props) {
    const { open, setOpen, ref } = usePopover<HTMLDivElement>();
    const [text, setText] = useState("");
    const [tried, setTried] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const hintId = useId();

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "g" || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
            // A dialog over the calendar (an event editor, search) owns the keyboard.
            if (document.querySelector("[role='dialog']")) return;
            e.preventDefault();
            setOpen(true);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [setOpen]);

    useEffect(() => {
        if (open) inputRef.current?.focus();
        else {
            setText("");
            setTried(false);
        }
    }, [open]);

    const now = new Date();
    const goTo = text.trim() ? parseGoToDate(text, { now, timeZone, dateFormat }) : null;
    const hint = !text.trim()
        ? "Try “next fri”, “dec 25” or “3 days ago”"
        : goTo
          ? `→ ${goToLabel(goTo, civilFromDate(now, timeZone))}`
          : tried
            ? "Couldn’t read that as a date"
            : "…";

    function submit(e: React.FormEvent) {
        e.preventDefault();
        if (!goTo) return setTried(true);
        onGo(goTo);
        setOpen(false);
    }

    return (
        <div className="cal-goto" ref={ref}>
            <button
                type="button"
                className={open ? "is-active" : undefined}
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                aria-label="Go to date"
                title="Go to a date (g)"
            >
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                    <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <span className="cal-goto-label">Go to</span>
            </button>
            {open && (
                <form className="cal-goto-pop" onSubmit={submit} role="search">
                    <input
                        ref={inputRef}
                        value={text}
                        onChange={(e) => {
                            setText(e.target.value);
                            setTried(false);
                        }}
                        placeholder="Go to a date…"
                        aria-label="Date to go to"
                        aria-describedby={hintId}
                        aria-invalid={tried && !goTo}
                        autoComplete="off"
                        enterKeyHint="go"
                    />
                    <p id={hintId} className={`cal-goto-hint${goTo ? " is-ok" : tried ? " is-bad" : ""}`} aria-live="polite">
                        {hint}
                    </p>
                </form>
            )}
        </div>
    );
}
