import { QueryClient, useMutation } from "@tanstack/solid-query";
import { createRoot, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import { dismissNotice, notices } from "../../_components/notice/notices";
import { favoritePulseFor } from "../../_components/icon/_favoritePulse";
import { shownIsFavorite } from "../../_components/icon/_shownFavorite";
import { Uuid } from "../../_models/Uuid";
import { FAVORITE_NOT_SAVED, favoriteMutationOptions } from "./_favoriteMutation";

interface Item {
    id: Uuid;
}

const item = { id: "one" as Uuid };

/*
   Through solid-query's own `useMutation`, which runs each mutate as a Solid
   action - core TanStack does not, and a test through it passed while the
   page showed nothing until the server answered. The server is a list of
   answers the test settles by hand, and the cache is one flag: what `apply`
   last wrote. What is on screen is that flag read through the overlay.
*/
const harness = () => {
    const answers: { resolve: () => void; reject: () => void }[] = [];
    let stored = false;

    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });

    // as a screen makes one: its own options, its own mutation
    const screen = () => {
        const options = favoriteMutationOptions<Item>({
            post: () =>
                new Promise<Response>((resolve, reject) =>
                    answers.push({
                        resolve: () => resolve(new Response()),
                        reject: () => reject(new Error("refused"))
                    })
                ),
            apply: (_id, isFavorite) => {
                stored = isFavorite;
            }
        });
        const mutation = createRoot(() =>
            useMutation(
                () => options,
                () => queryClient
            )
        );

        return (isFavorite: boolean) =>
            mutation.mutate({ item, isFavorite }).catch(() => undefined);
    };

    const click = screen();
    // the same item favorited from somewhere else - a grid, then its shortcut
    const clickElsewhere = screen();

    // for TanStack and the action to move on
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));

    const shown = () => {
        flush();

        return shownIsFavorite({ id: item.id, isFavorite: stored });
    };

    const start = (isFavorite: boolean) => {
        stored = isFavorite;
    };

    return { answers, click, clickElsewhere, settle, shown, start };
};

const shownNotices = () => {
    flush();

    return notices().map(notice => notice.text);
};

afterEach(() => {
    flush();
    notices().forEach(notice => dismissNotice(notice.id));
    flush();
});

describe("a favorite toggle", () => {
    test("shows, and pulses, before the server has answered", async () => {
        const { click, settle, shown, answers } = harness();

        const done = click(true);
        await settle();

        expect(answers).toHaveLength(1);
        expect(shown()).toBe(true);
        flush();
        expect(favoritePulseFor(item.id)).toBeDefined();

        // and once saved, held by the cache rather than the overlay
        answers[0]!.resolve();
        await done;
        expect(shown()).toBe(true);
    });

    test("refused, is put back and says so", async () => {
        const { click, settle, shown, answers } = harness();

        const done = click(true);
        await settle();
        answers[0]!.reject();
        await done;

        expect(shown()).toBe(false);
        expect(shownNotices()).toEqual([FAVORITE_NOT_SAVED]);
    });

    test("an earlier click refused leaves a later one standing", async () => {
        const { click, settle, shown, answers } = harness();

        const first = click(true);
        await settle();
        const second = click(false);
        await settle();

        answers[0]!.reject();
        await first;
        expect(shown()).toBe(false);
        expect(shownNotices()).toEqual([]);

        answers[1]!.resolve();
        await second;
        expect(shown()).toBe(false);
    });

    test("clicked on two screens, is still one item with one latest click", async () => {
        const { click, clickElsewhere, settle, shown, answers } = harness();

        const first = click(true);
        await settle();
        const second = clickElsewhere(false);
        await settle();

        answers[0]!.reject();
        await first;
        expect(shown()).toBe(false);
        expect(shownNotices()).toEqual([]);

        answers[1]!.resolve();
        await second;
        expect(shown()).toBe(false);
        // nor afterwards: a notice written during the later click waits for it to land
        expect(shownNotices()).toEqual([]);
    });

    test("an earlier click answering after a later one does not undo it", async () => {
        const { click, settle, shown, answers } = harness();

        const first = click(true);
        await settle();
        const second = click(false);
        await settle();

        answers[1]!.resolve();
        await second;
        answers[0]!.resolve();
        await first;

        expect(shown()).toBe(false);
    });

    test("an earlier click saved while a later one is in flight leaves the later one to finish", async () => {
        const { click, settle, shown, answers } = harness();

        const first = click(true);
        await settle();
        const second = click(false);
        await settle();

        answers[0]!.resolve();
        await first;
        answers[1]!.resolve();
        await second;

        expect(shown()).toBe(false);
    });

    test("two refused go back to what the server last held, not to the screen before the last", async () => {
        const { click, settle, shown, answers, start } = harness();

        // a favorite, unmarked and marked again
        start(true);
        const first = click(false);
        await settle();
        const second = click(true);
        await settle();

        answers[0]!.reject();
        await first;
        answers[1]!.reject();
        await second;

        // the screen showed it unmarked when the second click was made; the server never did
        expect(shown()).toBe(true);
        expect(shownNotices()).toEqual([FAVORITE_NOT_SAVED]);
    });

    test("refused after an earlier click was saved, goes back to the saved one", async () => {
        const { click, settle, shown, answers } = harness();

        const first = click(true);
        await settle();
        const second = click(false);
        await settle();

        answers[0]!.resolve();
        await first;
        answers[1]!.reject();
        await second;

        expect(shown()).toBe(true);
    });
});
