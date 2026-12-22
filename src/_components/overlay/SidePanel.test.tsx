import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import { atWidth } from "../../_testing/breakpoints";
import SidePanel from "./SidePanel";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const page = (width: number, startsOpen: boolean) => {
    atWidth(width);

    const [open, setOpen] = createSignal(startsOpen);

    render(() => (
        <MediaBreakpointProvider>
            <button onClick={() => setOpen(true)}>Open</button>
            <SidePanel open={open()} onClose={() => setOpen(false)} title="Inspector">
                <button>Inside</button>
            </SidePanel>
        </MediaBreakpointProvider>
    ));
    flush();

    return screen.getByRole("button", { name: "Open" });
};

const press = (button: HTMLElement) => {
    button.focus();
    fireEvent.click(button);
    flush();
};

test("opened over the page it takes the keyboard, and gives it back when closed", () => {
    const opener = page(800, false);

    press(opener);
    expect(document.activeElement).toBe(screen.getByRole("dialog", { name: "Inspector" }));

    screen.getByRole("button", { name: "Inside" }).focus();
    fireEvent.keyDown(window, { key: "Escape" });
    flush();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
});

test("already open as the page arrives, it leaves the keyboard where it is", () => {
    page(800, true);

    expect(screen.getByRole("dialog", { name: "Inspector" })).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
});

test("beside the page it is part of it, and does not take the keyboard", () => {
    const opener = page(1200, false);

    press(opener);
    expect(screen.getByRole("complementary", { name: "Inspector" })).toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
});
