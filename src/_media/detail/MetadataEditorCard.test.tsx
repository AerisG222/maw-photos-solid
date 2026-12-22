import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { GpsDetail } from "../../_models/GpsDetail";
import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../../_testing/api";
import MetadataEditorCard from "./MetadataEditorCard";

/*
   What the API holds for each photo, answered from the cache the card reads.
   solid-query 6 reconciles each new answer into one store, so stepping between
   two photos that both have no override changes nothing the card can see in
   the answer.
*/
const client = testQueryClient();
const stored = new Map<string, GpsDetail>();

const storeOverride = (override?: { latitude: number; longitude: number }, id = "a") => {
    const detail = { override } as unknown as GpsDetail;

    stored.set(id, detail);
    client.setQueryData(queryKeys.media.gps(id as Uuid), detail);
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    client.clear();
    stored.clear();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const mount = () => {
    const [active, setActive] = createSignal(media("a"));

    answering(path => stored.get(/^media\/([^/]+)\/gps$/.exec(path)?.[1] ?? "") ?? {});

    render(() => (
        <ApiProvider client={client}>
            <MetadataEditorCard
                activeCategory={undefined}
                activeMedia={active()}
                requestMoveNext={() => undefined}
            />
        </ApiProvider>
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
        storeOverride(undefined, "b");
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

describe("saving an override", () => {
    const type = (name: string, value: string) => {
        fireEvent.input(screen.getByRole("textbox", { name }), { target: { value } });
        flush();
    };

    // the card, with the api refusing or taking each write
    const mountSaving = (refuse: boolean) => {
        storeOverride(undefined);
        storeOverride(undefined, "b");

        const [active, setActive] = createSignal(media("a"));
        const requestMoveNext = vi.fn();
        const asked = answering((_path, init) =>
            init?.method === "PUT" && refuse ? failure(500) : {}
        );

        render(() => (
            <ApiProvider client={client}>
                <MetadataEditorCard
                    activeCategory={undefined}
                    activeMedia={active()}
                    requestMoveNext={requestMoveNext}
                />
            </ApiProvider>
        ));
        flush();

        type("Override latitude", "41.69");
        type("Override longitude", "-70.2");

        return { asked, requestMoveNext, setActive };
    };

    // the browser's own rule: Enter presses the form's first submit button
    test("is what Enter does", () => {
        mountSaving(false);

        expect(document.querySelector("form button:not([type=button])")).toBe(
            screen.getByRole("button", { name: "Save" })
        );
    });

    test("moves on once it is saved", async () => {
        const { asked, requestMoveNext } = mountSaving(false);

        fireEvent.click(screen.getByRole("button", { name: "Save Move Next" }));

        await vi.waitFor(() => expect(requestMoveNext).toHaveBeenCalledOnce());
        expect(asked).toContain("PUT media/a/gps");
    });

    test("says so when it is refused, stays there, and forgets it on the next photo", async () => {
        const { requestMoveNext, setActive } = mountSaving(true);

        fireEvent.click(screen.getByRole("button", { name: "Save Move Next" }));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "That location could not be saved."
        );
        expect(requestMoveNext).not.toHaveBeenCalled();

        setActive(media("b"));
        flush();
        expect(screen.queryByRole("alert")).toBeNull();
    });
});
