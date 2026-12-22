import { createRoot } from "solid-js";
import { expect, test, vi } from "vitest";

import { tap } from "./Tap";

const touch = (type: string, x: number, y: number) =>
    Object.assign(new Event(type), { changedTouches: [{ screenX: x, screenY: y }] });

test.each([
    ["in place", 0, 0, 1],
    ["a finger's wobble", -3, 4, 1],
    ["a swipe left", -120, 0, 0],
    ["a swipe right", 120, 0, 0],
    ["a swipe up", 0, -120, 0],
    ["a swipe down", 0, 120, 0]
])("a touch that ends %s", (_, dx, dy, taps) => {
    const onTap = vi.fn();
    const el = document.createElement("div");

    createRoot(dispose => {
        tap(onTap)(el);
        el.dispatchEvent(touch("touchstart", 200, 200));
        el.dispatchEvent(touch("touchend", 200 + dx, 200 + dy));
        dispose();
    });

    expect(onTap).toHaveBeenCalledTimes(taps);
});
