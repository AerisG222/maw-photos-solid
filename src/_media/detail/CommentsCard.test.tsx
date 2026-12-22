import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";

import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../../_testing/api";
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

describe("the comments on a photo", () => {
    test("say they could not load, ask again when told to, and leave the box writable", async () => {
        let fail = true;
        answering(() =>
            fail
                ? failure(500)
                : [
                      {
                          commentId: "c1",
                          createdBy: "ann",
                          created: "2026-01-02T00:00:00Z",
                          modified: "2026-01-02T00:00:00Z",
                          body: "lovely light"
                      }
                  ]
        );

        render(() => (
            <ApiProvider>
                <CommentsCard activeCategory={undefined} activeMedia={media("a")} />
            </ApiProvider>
        ));

        expect(await screen.findByText("Could not load the comments")).toBeInTheDocument();

        const box = screen.getByPlaceholderText<HTMLTextAreaElement>("Comment");
        fireEvent.input(box, { target: { value: "still here" } });
        expect(box.value).toBe("still here");

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("lovely light")).toBeInTheDocument();
        expect(box.value).toBe("still here");
    });
});

test("a comment that is refused says so, and is kept to try again", async () => {
    const client = testQueryClient();

    client.setQueryData(queryKeys.media.comments("a" as Uuid), []);
    answering((_path, init) => (init?.method === "POST" ? failure(500) : []));

    render(() => (
        <ApiProvider client={client}>
            <CommentsCard activeCategory={undefined} activeMedia={media("a")} />
        </ApiProvider>
    ));

    const box = screen.getByPlaceholderText<HTMLTextAreaElement>("Comment");

    fireEvent.input(box, { target: { value: "lovely light" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That comment could not be saved.");
    expect(box.value).toBe("lovely light");
});
