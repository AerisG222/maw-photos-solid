import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, createStore, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { MediaContext } from "../../_contexts/api/MediaContext";
import MetadataEditorCard from "./MetadataEditorCard";

/*
   The query stood in for the way solid-query 6 answers: one store for its
   data, each new answer reconciled into it. So stepping between two photos
   that both have no override changes nothing the card can see in the answer.
*/
const [answer, setAnswer] = createRoot(() =>
    createStore<{ override?: { latitude: number; longitude: number } }>({})
);

const mediaService = {
    gpsQuery: () => ({ isSuccess: true, data: answer }),
    setGpsOverrideMutation: { mutate: vi.fn() },
    clearGpsOverrideMutation: { mutate: vi.fn() }
} as never;

const storeOverride = (override?: { latitude: number; longitude: number }) =>
    setAnswer(s => {
        s.override = override;
    });

afterEach(cleanup);

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const mount = () => {
    const [active, setActive] = createSignal(media("a"));

    render(() => (
        <MediaContext value={mediaService}>
            <MetadataEditorCard
                activeCategory={undefined}
                activeMedia={active()}
                requestMoveNext={() => undefined}
            />
        </MediaContext>
    ));

    flush();

    const latitude = () => screen.getAllByPlaceholderText<HTMLInputElement>("Override")[0]!;

    return { setActive, latitude };
};

describe("the GPS override boxes", () => {
    test("show what is stored, and follow it when it changes", () => {
        storeOverride({ latitude: 1.5, longitude: 2.5 });
        const { latitude } = mount();

        flush();
        expect(latitude().value).toBe("1.5");

        storeOverride({ latitude: 3, longitude: 4 });
        flush();

        expect(latitude().value).toBe("3");
    });

    test("start again on another photo, even where neither has an override", () => {
        storeOverride(undefined);
        const { setActive, latitude } = mount();

        fireEvent.input(latitude(), { target: { value: "12.25" } });
        expect(latitude().value).toBe("12.25");

        setActive(media("b"));
        flush();

        expect(latitude().value).toBe("");
    });

    /*
       Once colored red and nothing more: a screen reader heard nothing amiss, and
       nobody was told what the box wanted.
    */
    test("say so when what is typed is not a number, and what they want instead", () => {
        storeOverride(undefined);
        mount();

        const box = screen.getByRole("textbox", { name: "Override latitude" });

        expect(box).toHaveAttribute("aria-invalid", "false");

        fireEvent.input(box, { target: { value: "north" } });
        flush();

        expect(box).toHaveAttribute("aria-invalid", "true");
        expect(box).toHaveAccessibleDescription("A number, such as 41.69");

        fireEvent.input(box, { target: { value: "41.69" } });
        flush();

        expect(box).toHaveAttribute("aria-invalid", "false");
    });
});
