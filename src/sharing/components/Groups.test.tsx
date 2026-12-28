import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { JSX } from "@solidjs/web";
import { Loading } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { WithRouter } from "../../_router/testing";
import { id } from "../../_testing/access";
import { ApiProvider } from "../../_testing/api";
import { invitation, ownGroup, servingSharing, signedInAs } from "../../_testing/sharing";
import GroupList from "./GroupList";
import InvitationList from "./InvitationList";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const owner = () => signedInAs("anna", ["category:create"]);

const mount = (what: () => JSX.Element, auth = owner()) =>
    render(() => (
        <ApiProvider>
            <AuthContext value={auth}>
                <WithRouter>
                    <Loading>{what()}</Loading>
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

const link = { id: id("i"), token: "abc", expires: "2027-07-08T12:00:00Z" };

test("makes a group, and offers to rename or delete only one's own", async () => {
    const written = servingSharing({
        "groups/mine": [
            ownGroup("friends"),
            ownGroup("club", { ownerId: id("max"), ownerName: "Max", memberCount: null }),
            // one of the site's is not for leaving
            ownGroup("family", { ownerId: null, ownerName: null })
        ]
    });

    mount(() => <GroupList />);

    expect(await screen.findByRole("button", { name: "Rename friends" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rename club" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave club" })).toBeInTheDocument();
    expect(screen.queryByText("family")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New group" }));
    fireEvent.input(await screen.findByLabelText("Name"), { target: { value: "Hikers" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(written).toEqual([["POST groups", { name: "Hikers" }]]));
});

test("somebody who owns nothing can only leave", async () => {
    const written = servingSharing({ "groups/mine": [ownGroup("friends")] });

    mount(() => <GroupList />, signedInAs("max"));
    fireEvent.click(await screen.findByRole("button", { name: "Leave friends" }));
    expect(screen.queryByRole("button", { name: "New group" })).not.toBeInTheDocument();
    fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Leave" })
    );

    await waitFor(() =>
        expect(written).toEqual([
            [`DELETE groups/${id("friends")}/members/${id("max")}`, undefined]
        ])
    );
});

test("people are added, removed on the second press, and invited", async () => {
    const written = servingSharing(
        {
            "groups/mine": [ownGroup("friends")],
            [`groups/${id("friends")}/members`]: [
                {
                    id: id("max"),
                    name: "Max",
                    email: "max@example.test",
                    emailVerified: false,
                    added: "2027-07-01T12:00:00Z"
                }
            ],
            "groups/people": [
                { id: id("max"), name: "Max", groupIds: [id("friends")] },
                { id: id("gran"), name: "Gran", groupIds: [] }
            ]
        },
        request => (request === "POST invitations" ? link : undefined)
    );

    mount(() => <GroupList />);
    fireEvent.click(await screen.findByRole("button", { name: "friends" }));

    const dialog = await screen.findByRole("dialog", { name: "friends" });

    expect(await within(dialog).findByText(/max@example.test/)).toHaveTextContent("(not verified)");
    expect(dialog).toHaveTextContent("They will see the 1 category already shared");

    const picker = await within(dialog).findByRole("combobox", { name: "Add to the group" });

    expect(within(picker).queryByRole("option", { name: "Max" })).not.toBeInTheDocument();
    fireEvent.change(picker, { target: { value: id("gran") } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(written).toHaveLength(1));

    fireEvent.click(await within(dialog).findByRole("button", { name: "Remove Max" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Really remove Max" }));
    await waitFor(() => expect(written).toHaveLength(2));

    fireEvent.click(within(dialog).getByRole("button", { name: "Make a link" }));
    expect(await within(dialog).findByLabelText("Invitation link")).toHaveValue(
        `${window.location.origin}/auth/invitation#abc`
    );

    expect(written).toEqual([
        [`PUT groups/${id("friends")}/members/${id("gran")}`, undefined],
        [`DELETE groups/${id("friends")}/members/${id("max")}`, undefined],
        ["POST invitations", { groupId: id("friends") }]
    ]);
});

test("invitations: made for a group and an address, revoked, and who still needs a group", async () => {
    const accepted = {
        state: "accepted" as const,
        groupId: null,
        groupName: null,
        acceptedAt: "2027-07-02T12:00:00Z"
    };
    const written = servingSharing(
        {
            invitations: [
                invitation("a", { email: "max@example.test" }),
                invitation("b", { ...accepted, acceptedBy: id("gran"), acceptedByName: "Gran" }),
                invitation("c", { ...accepted, acceptedBy: id("tom"), acceptedByName: "Tom" })
            ],
            "groups/mine": [ownGroup("friends"), ownGroup("club", { ownerId: id("max") })],
            "groups/people": [
                { id: id("gran"), name: "Gran", groupIds: [] },
                { id: id("tom"), name: "Tom", groupIds: [id("friends")] }
            ]
        },
        request => (request === "POST invitations" ? link : undefined)
    );

    mount(() => <InvitationList />);

    const list = await screen.findByRole("list", { name: "Sent" });
    const [, gran, tom] = within(list).getAllByRole("listitem");

    await waitFor(() => expect(gran).toHaveTextContent("in no group of yours yet"));
    expect(tom).not.toHaveTextContent("in no group of yours yet");

    const picker = screen.getByRole("combobox", { name: "Into the group" });

    await within(picker).findByRole("option", { name: "friends" });
    expect(within(picker).queryByRole("option", { name: "club" })).not.toBeInTheDocument();
    fireEvent.change(picker, { target: { value: id("friends") } });
    fireEvent.input(await screen.findByLabelText(/Only for this email address/), {
        target: { value: "tom@example.test" }
    });
    fireEvent.click(await screen.findByRole("button", { name: "Make a link" }));
    expect(await screen.findByLabelText("Invitation link")).toBeInTheDocument();

    fireEvent.click(
        screen.getByRole("button", { name: "Revoke the invitation for max@example.test" })
    );

    await waitFor(() =>
        expect(written).toEqual([
            ["POST invitations", { groupId: id("friends"), email: "tom@example.test" }],
            [`DELETE invitations/${id("a")}`, undefined]
        ])
    );
});
