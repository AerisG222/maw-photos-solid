import { expect, test } from "vitest";

import { shareLink } from "../_testing/sharing";
import { byLastUsed, describeLinkState, fromLocalInput, toLocalInput } from "./ShareLink";

test("says whether it works, and until when", () => {
    const moment = (date: string) => `<${date}>`;

    expect(describeLinkState({ state: "working", expires: null }, moment)).toBe(
        "Works until you turn it off"
    );
    expect(describeLinkState({ state: "working", expires: "x" }, moment)).toBe("Works until <x>");
    expect(describeLinkState({ state: "ended", expires: "x" }, moment)).toBe("Ended <x>");
    expect(describeLinkState({ state: "off", expires: "x" }, moment)).toBe("Turned off");
});

test("one never opened counts from when it was made", () => {
    const links = [
        shareLink("today", { lastUsed: "2027-07-09T12:00:00Z" }),
        shareLink("new", { created: "2027-07-08T12:00:00Z" }),
        shareLink("forgotten", { created: "2027-01-01T12:00:00Z" })
    ];

    expect(links.sort(byLastUsed).map(l => l.label)).toEqual(["forgotten", "new", "today"]);
});

test("an end goes through its input by the reader's own clock", () => {
    const typed = new Date(2027, 6, 4, 18, 30);

    expect(fromLocalInput("2027-07-04T18:30")).toBe(typed.toISOString());
    expect(toLocalInput(typed.toISOString())).toBe("2027-07-04T18:30");
    expect(fromLocalInput("")).toBeNull();
    expect(toLocalInput(null)).toBe("");
});

test("an end left alone keeps the seconds the input does not show", () => {
    const was = "2027-07-04T18:30:42.123Z";

    expect(fromLocalInput(toLocalInput(was), was)).toBe(was);
    expect(fromLocalInput("", was)).toBeNull();
});
