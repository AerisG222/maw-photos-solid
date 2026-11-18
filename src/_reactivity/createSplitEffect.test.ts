import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import { createSplitEffect } from "./createSplitEffect";

let dispose: () => void = () => undefined;

// effects in a root wait for it to return, so changes are made outside it
const inRoot = <T>(fn: () => T): T =>
    createRoot(d => {
        dispose = d;

        return fn();
    });

describe("createSplitEffect", () => {
    afterEach(() => dispose());

    test("applies with the computed value and the one before it", () => {
        const calls: [number, number | undefined][] = [];
        const setCount = inRoot(() => {
            const [count, setCount] = createSignal(1);

            createSplitEffect(count, (value, previous) => {
                calls.push([value, previous]);
            });

            return setCount;
        });

        setCount(2);

        expect(calls).toEqual([
            [1, undefined],
            [2, 1]
        ]);
    });

    test("tracks only what compute reads, not what apply reads", () => {
        let runs = 0;
        const [tracked, setTracked] = createSignal(0);
        const [other, setOther] = createSignal(0);

        inRoot(() =>
            createSplitEffect(tracked, () => {
                other();
                runs++;
            })
        );

        setOther(1);
        expect(runs).toBe(1);

        setTracked(1);
        expect(runs).toBe(2);
    });

    test("deferred, it skips the first run and acts on changes", () => {
        const seen: number[] = [];
        const setCount = inRoot(() => {
            const [count, setCount] = createSignal(1);

            createSplitEffect(count, value => void seen.push(value), { defer: true });

            return setCount;
        });

        expect(seen).toEqual([]);

        setCount(2);
        expect(seen).toEqual([2]);
    });

    test("runs a returned cleanup before the next apply, and on disposal", () => {
        const log: string[] = [];
        const setCount = inRoot(() => {
            const [count, setCount] = createSignal(1);

            createSplitEffect(count, value => {
                log.push(`apply ${value}`);

                return () => log.push(`cleanup ${value}`);
            });

            return setCount;
        });

        setCount(2);
        dispose();

        expect(log).toEqual(["apply 1", "cleanup 1", "apply 2", "cleanup 2"]);
    });

    test("does not compare: an equal value still applies, as in Solid 2", () => {
        let runs = 0;
        const [source, setSource] = createSignal({ id: 1 });

        inRoot(() =>
            createSplitEffect(
                () => source().id,
                () => void runs++
            )
        );

        setSource({ id: 1 });

        expect(runs).toBe(2);
    });
});
