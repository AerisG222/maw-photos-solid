import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";

import { MediaContext } from "../../_contexts/api/MediaContext";
import CommentsCard from "./CommentsCard";

const mediaService = {
    commentsQuery: () => ({ isSuccess: true, data: [], refetch: vi.fn() }),
    addCommentMutation: { mutate: vi.fn(), isPending: false }
} as never;

afterEach(cleanup);

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

describe("a comment being written", () => {
    test("is left behind on stepping to another photo, not posted beneath it", () => {
        const [active, setActive] = createSignal(media("a"));

        render(() => (
            <MediaContext value={mediaService}>
                <CommentsCard activeCategory={undefined} activeMedia={active()} />
            </MediaContext>
        ));

        const box = screen.getByPlaceholderText<HTMLTextAreaElement>("Comment");

        fireEvent.input(box, { target: { value: "lovely light" } });
        expect(box.value).toBe("lovely light");

        setActive(media("b"));
        flush();

        expect(box.value).toBe("");
    });
});
