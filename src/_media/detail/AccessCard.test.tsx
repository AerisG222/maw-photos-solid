import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { queryKeys } from "../../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../../_testing/api";
import { groupId, siteGroup } from "../../_testing/groups";
import { signedIn } from "../../_testing/auth";
import { AuthContext } from "../../_contexts/AuthContext";
import Card from "./AccessCard";

// who is looking: an admin, unless a test says otherwise
const reader = { isAdmin: true, permissions: [] as string[] };

const AccessCard = (props: { activeMedia: Media }) => (
    <AuthContext value={signedIn({ accountStatus: reader })}>
        <Card activeMedia={props.activeMedia} />
    </AuthContext>
);

const groups = ["admin", "friend", "family"].map(siteGroup);

/*
   The groups there are, and each photo's restriction, as the cache holds them.
   solid-query 6 reconciles each new answer into one store, so stepping between
   two unrestricted photos changes nothing the card can see in the answer.
*/
const unrestricted = (...ids: string[]) => {
    const client = testQueryClient();

    client.setQueryData(queryKeys.groups.all(), groups);

    for (const id of ids) {
        client.setQueryData(queryKeys.media.groups(id as Uuid), []);
    }

    answering(path => (path === "groups" ? groups : []));

    return client;
};

afterEach(() => {
    cleanup();
    reader.isAdmin = true;
    vi.unstubAllGlobals();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const ticked = (group: string) =>
    screen.getByRole<HTMLInputElement>("checkbox", { name: group }).checked;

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
            path === "groups"
                ? groups
                : new Promise(resolve => {
                      land = () => resolve([groupId("friend")]);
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
        answering(path => (path === "groups" ? groups : fail ? failure(500) : []));

        render(() => (
            <ApiProvider>
                <AccessCard activeMedia={media("a")} />
            </ApiProvider>
        ));

        expect(
            await screen.findByText("Could not load who may see this media")
        ).toBeInTheDocument();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText(/Not restricted/)).toBeInTheDocument();
        expect(ticked("admin")).toBe(true);
    });
});

/*
   Enter on a group's box presses the form's first submit button. That was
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

// restricted to one somebody made and called admin, an admin would not see the photo themselves
test("ticks the site's admin group, not one of somebody's own by that name", () => {
    const client = unrestricted("a");
    const theirs = { id: "id-theirs" as Uuid, name: "admin", ownerId: "id-somebody" as Uuid };

    client.setQueryData(queryKeys.groups.all(), [theirs, ...groups]);

    render(() => (
        <ApiProvider client={client}>
            <AccessCard activeMedia={media("a")} />
        </ApiProvider>
    ));
    flush();

    expect(
        screen.getAllByRole<HTMLInputElement>("checkbox", { name: "admin" }).map(box => box.checked)
    ).toEqual([false, true]);
});

/*
   Left without the admin group, an admin would lose the photo themselves. For
   anybody else the API keeps the group on, so there is nothing to warn about.
*/
test.each([
    [true, 0],
    [false, 1]
])("leaving the admin group off is asked about first (admin: %s)", async (isAdmin, saves) => {
    reader.isAdmin = isAdmin;
    reader.permissions = ["category:share"];
    const client = unrestricted("a");
    const asked = answering(path => (path === "groups" ? groups : [groupId("friend")]));

    render(() => (
        <ApiProvider client={client}>
            <AccessCard activeMedia={media("a")} />
        </ApiProvider>
    ));
    flush();

    fireEvent.click(screen.getByRole("checkbox", { name: "admin" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "friend" }));
    fireEvent.click(screen.getByRole("button", { name: "Restrict" }));
    flush();

    await vi.waitFor(() =>
        expect(asked.filter(call => call === "PUT media/a/groups")).toHaveLength(saves)
    );
    expect(screen.queryAllByText("Hide from Admins?")).toHaveLength(1 - saves);
});
