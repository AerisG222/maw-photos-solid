import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../../_testing/api";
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

describe("who may see the photo, being asked", () => {
    test("waits for the answer, then shows the photo's restriction", async () => {
        let land!: () => void;
        answering(path =>
            path === "roles"
                ? ["admin", "friend", "family"]
                : new Promise(resolve => {
                      land = () => resolve(["friend"]);
                  })
        );

        render(() => (
            <ApiProvider>
                <AccessCard activeMedia={media("a")} />
            </ApiProvider>
        ));

        await vi.waitFor(() => expect(land).toBeDefined());
        expect(screen.queryByRole("checkbox", { name: "friend" })).toBeNull();

        land();

        expect(await screen.findByText("friend", { selector: "strong" })).toBeInTheDocument();
        expect(ticked("friend")).toBe(true);
        expect(ticked("admin")).toBe(false);
    });

    test("says it could not load, and asks again when told to", async () => {
        let fail = true;
        answering(path => (path === "roles" ? ["admin", "friend"] : fail ? failure(500) : []));

        render(() => (
            <ApiProvider>
                <AccessCard activeMedia={media("a")} />
            </ApiProvider>
        ));

        expect(
            await screen.findByText("Could not load who may see this photo")
        ).toBeInTheDocument();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText(/Not restricted/)).toBeInTheDocument();
        expect(ticked("admin")).toBe(true);
    });
});

/*
   Enter on a role's box presses the form's first submit button. That was
   Cancel, which quietly put the boxes back to how they were.
*/
test("Enter among the boxes saves, rather than cancelling", () => {
    const client = unrestricted("a");

    render(() => (
        <ApiProvider client={client}>
            <AccessCard activeMedia={media("a")} />
        </ApiProvider>
    ));
    flush();

    const submits = screen
        .getAllByRole<HTMLButtonElement>("button")
        .filter(button => button.type === "submit");

    expect(submits.map(button => button.textContent)).toEqual(["Restrict"]);
});
