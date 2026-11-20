import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, testQueryClient } from "../../_testing/api";
import AccessCard from "./AccessCard";

/*
   The roles there are, and each photo's restriction, as the cache holds them.
   solid-query 6 reconciles each new answer into one store, so stepping between
   two unrestricted photos changes nothing the card can see in the answer.
*/
const unrestricted = (...ids: string[]) => {
    const client = testQueryClient();

    client.setQueryData(queryKeys.roles.all(), ["admin", "friend", "family"]);

    for (const id of ids) {
        client.setQueryData(queryKeys.media.roles(id as Uuid), []);
    }

    answering(path => (path === "roles" ? ["admin", "friend", "family"] : []));

    return client;
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const ticked = (role: string) =>
    screen.getByRole<HTMLInputElement>("checkbox", { name: role }).checked;

describe("who may see the photo", () => {
    test("starts again on another photo, even where neither is restricted", () => {
        const [active, setActive] = createSignal(media("a"));

        const client = unrestricted("a", "b");

        render(() => (
            <ApiProvider client={client}>
                <AccessCard activeMedia={active()} />
            </ApiProvider>
        ));
        flush();

        expect(ticked("admin")).toBe(true);
        expect(ticked("friend")).toBe(false);

        fireEvent.click(screen.getByRole("checkbox", { name: "friend" }));
        expect(ticked("friend")).toBe(true);

        setActive(media("b"));
        flush();

        expect(ticked("admin")).toBe(true);
        expect(ticked("friend")).toBe(false);
    });
});
