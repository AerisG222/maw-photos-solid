import { createRoot } from "solid-js";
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
   provider mounts, and settings change later, from event handlers. A root holds
   its effects until it returns, so changes made inside it would not show what a
   user's click does.
*/
let dispose: () => void = () => undefined;

const mount = () =>
    createRoot(d => {
        dispose = d;

        return createPersistedStore(KEY, structuredClone(initial));
    });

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

        expect(state.count).toBe(1);
        expect(stored()?.count).toBe(1);
    });

    test("a change to a nested field is saved too", () => {
        const [, update] = mount();

        update({ nested: { on: true, name: "b" } });

        expect(stored()?.nested).toEqual({ on: true, name: "b" });
    });

    test("several changes in a row all land, and leave the other fields alone", () => {
        const [, update] = mount();

        update({ count: 1 });
        update({ count: 2 });
        update({ nested: { on: true, name: "a" } });

        expect(stored()).toEqual({ count: 2, nested: { on: true, name: "a" } });
    });

    test("stops saving once its owner is gone", () => {
        const [, update] = mount();

        dispose();
        update({ count: 5 });

        expect(stored()?.count).toBe(0);
    });
});
