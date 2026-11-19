import { DiagnosticCode, DiagnosticEvent, OBSERVE } from "solid-js";

/*
   Every test is also a check that Solid had nothing to say.

   Solid 2's dev build reports what it can see going wrong - a read that will
   not update, a write from where writes are refused, a boundary held by
   nothing - as diagnostics with stable codes. In the page they are lines in
   the console that nobody reads; here each one fails the test it came from, so
   the whole suite is a net for them rather than a handful of screens.

   A library's own report, which nothing here can repair, is named below with
   the reason, so the list stays short and every entry is a known one. A test
   that provokes a report on purpose says so with `expectDiagnostics`.
*/

interface Known {
    why: string;
    matches: (event: DiagnosticEvent) => boolean;
}

const LIBRARY_DIAGNOSTICS: Known[] = [
    {
        why:
            "Kobalte 2's Tooltip seeds its safe-area signal from `placement` in its body. Its " +
            "popper reads the real placement tracked, so nothing is lost; remove when Kobalte untracks it.",
        matches: event =>
            event.code === "STRICT_READ_UNTRACKED" &&
            event.nodeName === "placement" &&
            event.data?.strictRead === "<KobalteTooltip>"
    }
];

let capture: ReturnType<NonNullable<typeof OBSERVE>["diagnostics"]["capture"]> | undefined;
let expected: DiagnosticCode[] = [];

// for a test that provokes a report on purpose: these codes are its subject, not a fault
export const expectDiagnostics = (...codes: DiagnosticCode[]) => {
    expected.push(...codes);
};

export const startDiagnostics = () => {
    capture = OBSERVE?.diagnostics.capture();
    expected = [];
};

export const stopDiagnostics = () => {
    const events = capture?.stop() ?? [];
    capture = undefined;

    const unexpected = events.filter(
        event =>
            !expected.includes(event.code) &&
            !LIBRARY_DIAGNOSTICS.some(known => known.matches(event))
    );

    if (unexpected.length > 0) {
        const lines = unexpected.map(
            event =>
                `${event.message}\n    in ${(event.ownerPath ?? []).join(" › ")}${event.loc ? `\n    at ${event.loc}` : ""}`
        );

        throw new Error(`Solid reported ${unexpected.length} diagnostic(s):\n${lines.join("\n")}`);
    }
};
