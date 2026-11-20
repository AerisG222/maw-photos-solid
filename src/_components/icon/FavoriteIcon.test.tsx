import { cleanup, render } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import { Uuid } from "../../_models/Uuid";
import { pulseFavorite } from "./_favoritePulse";
import FavoriteIcon from "./FavoriteIcon";

afterEach(cleanup);

// the ids as a listing hands them over: read from its items, so reactive
const [ids] = createRoot(() => createSignal(["a" as Uuid, "b" as Uuid]));

const popping = (container: HTMLElement) =>
    [...container.querySelectorAll("span.inline-block")].map(span =>
        span.classList.contains("heart-pop")
    );

describe("a heart", () => {
    test("pops for its own item's click, and no other heart does", () => {
        const { container } = render(() => (
            <>
                <FavoriteIcon isFavorite={false} subjectId={ids()[0]} />
                <FavoriteIcon isFavorite={true} subjectId={ids()[1]} />
            </>
        ));

        pulseFavorite("b" as Uuid);
        flush();

        expect(popping(container)).toEqual([false, true]);
    });

    test("pops again for a second click on the same item", () => {
        const { container } = render(() => (
            <FavoriteIcon isFavorite={false} subjectId={ids()[0]} />
        ));
        const heart = container.querySelector("span.inline-block")!;

        pulseFavorite("a" as Uuid);
        flush();
        expect(heart.classList.contains("heart-pop")).toBe(true);

        // what the end of the animation does
        heart.dispatchEvent(new Event("animationend"));
        flush();
        expect(heart.classList.contains("heart-pop")).toBe(false);

        pulseFavorite("a" as Uuid);
        flush();
        expect(heart.classList.contains("heart-pop")).toBe(true);
    });
});
