import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";

import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, testQueryClient } from "../../_testing/api";
import CommentsCard from "./CommentsCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

describe("a comment being written", () => {
    test("is left behind on stepping to another photo, not posted beneath it", () => {
        const [active, setActive] = createSignal(media("a"));
        // neither photo has a comment yet
        const client = testQueryClient();
        client.setQueryData(queryKeys.media.comments("a" as Uuid), []);
        client.setQueryData(queryKeys.media.comments("b" as Uuid), []);
        answering(() => []);

        render(() => (
            <ApiProvider client={client}>
                <CommentsCard activeCategory={undefined} activeMedia={active()} />
            </ApiProvider>
        ));

        const box = screen.getByPlaceholderText<HTMLTextAreaElement>("Comment");

        fireEvent.input(box, { target: { value: "lovely light" } });
        expect(box.value).toBe("lovely light");

        setActive(media("b"));
        flush();

        expect(box.value).toBe("");
    });
});
