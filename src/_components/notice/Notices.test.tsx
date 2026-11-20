import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import Notices from "./Notices";
import { dismissNotice, notices, showNotice } from "./notices";

afterEach(() => {
    cleanup();
    flush();
    notices().forEach(notice => dismissNotice(notice.id));
    flush();
    vi.useRealTimers();
});

describe("notices", () => {
    test("are announced, said once however often, and go by themselves", () => {
        vi.useFakeTimers();
        render(() => <Notices />);

        showNotice("Could not save");
        showNotice("Could not save");
        flush();

        expect(screen.getByRole("status").textContent).toBe("Could not save");

        vi.advanceTimersByTime(6000);
        flush();

        expect(screen.queryByText("Could not save")).toBeNull();
    });

    test("can be dismissed", () => {
        render(() => <Notices />);

        showNotice("Could not save");
        flush();
        fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
        flush();

        expect(screen.queryByText("Could not save")).toBeNull();
    });
});
