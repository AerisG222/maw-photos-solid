import { createRoot, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createPersistedStore } from "./_persisted";

const KEY = "test|persisted";

interface Shape {
    count: number;
    nested: { on: boolean; name: string };
}

const initial: Shape = { count: 0, nested: { on: false, name: "a" } };

const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as Shape | null;

/*
   Made inside a root and then used outside it, the way the app does: the
   provider mounts, and settings change later, from event handlers. Solid 2
   lands writes - and runs the effects after them - at the end of the frame, so
   each step is flushed before it is looked at.
*/
let dispose: () => void = () => undefined;

const mount = () => {
    const persisted = createRoot(d => {
        dispose = d;

        return createPersistedStore(KEY, structuredClone(initial));
    });
    flush();

    return persisted;
};

describe("a persisted settings store", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => dispose());

    test("saves what was loaded, so the stored copy is in the current shape", () => {
        mount();

        expect(stored()).toEqual(initial);
    });

    test("saves the state after the change, not before it", () => {
        const [state, update] = mount();

        update({ count: 1 });
        flush();

        expect(state.count).toBe(1);
        expect(stored()?.count).toBe(1);
    });

    test("a change to a nested field is saved too", () => {
        const [, update] = mount();

        update({ nested: { on: true, name: "b" } });
        flush();

        expect(stored()?.nested).toEqual({ on: true, name: "b" });
    });

    test("several changes in a row all land, and leave the other fields alone", () => {
        const [, update] = mount();

        update({ count: 1 });
        update({ count: 2 });
        update({ nested: { on: true, name: "a" } });
        flush();

        expect(stored()).toEqual({ count: 2, nested: { on: true, name: "a" } });
    });

    test("stops saving once its owner is gone", () => {
        const [, update] = mount();

        dispose();
        update({ count: 5 });
        flush();

        expect(stored()?.count).toBe(0);
    });
});
