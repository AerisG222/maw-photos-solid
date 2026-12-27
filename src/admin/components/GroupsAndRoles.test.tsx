import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";
import { Component } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { ApiProvider } from "../../_testing/api";
import { id, refusal, servingAccess, user } from "../../_testing/access";
import { signedIn } from "../../_testing/auth";
import QueryBoundary from "../../_components/state/QueryBoundary";
import GroupAdmin from "./GroupAdmin";
import RoleAdmin from "./RoleAdmin";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (Screen: Component, isAdmin = true) =>
    render(() => (
        <ApiProvider>
            <AuthContext value={signedIn({ accountStatus: { status: "active", isAdmin } })}>
                <QueryBoundary errorTitle="Could not load">
                    <Screen />
                </QueryBoundary>
            </AuthContext>
        </ApiProvider>
    ));

const users = [user("anna", { groupIds: [id("family")], roleIds: [id("contributor")] })];

test("lists each group with who is in it, and only an unused one can go", async () => {
    const written = servingAccess({ users });
    mount(GroupAdmin);

    const table = within(await screen.findByRole("table", { name: "Site groups" }));

    expect(table.getByRole("row", { name: /^family anna 4 0/ })).toBeInTheDocument();
    expect(table.getByRole("button", { name: "Delete family" })).toBeDisabled();
    expect(table.queryByRole("button", { name: "Rename admin" })).not.toBeInTheDocument();

    fireEvent.click(table.getByRole("button", { name: "Delete unused" }));
    fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" })
    );

    await waitFor(() => expect(written).toEqual([["DELETE access/groups/id-unused", undefined]]));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
});

test("makes and renames a group, and says when the name is taken", async () => {
    const written = servingAccess({
        users,
        write: path =>
            path === "access/groups" ? refusal(409, "That name is already taken.") : undefined
    });
    mount(GroupAdmin);

    fireEvent.click(await screen.findByRole("button", { name: "New group" }));

    let dialog = within(await screen.findByRole("dialog", { name: "New Group" }));

    expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.input(dialog.getByRole("textbox", { name: "Name" }), {
        target: { value: " family " }
    });
    fireEvent.keyDown(dialog.getByRole("textbox", { name: "Name" }), { key: "Enter" });
    expect(await dialog.findByRole("alert")).toHaveTextContent("already taken");
    fireEvent.click(dialog.getByRole("button", { name: "Dismiss" }));

    fireEvent.click(screen.getByRole("button", { name: "Rename family" }));
    dialog = within(await screen.findByRole("dialog", { name: "Rename family" }));
    fireEvent.input(dialog.getByRole("textbox", { name: "Name" }), {
        target: { value: "relatives" }
    });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(written).toEqual([
        ["POST access/groups", { name: "family" }],
        ["PUT access/groups/id-family", { name: "relatives" }]
    ]);
});

test("changes what a role allows", async () => {
    const written = servingAccess({ users });
    mount(RoleAdmin);

    const contributor = within(await screen.findByRole("region", { name: "contributor" }));

    expect(contributor.getByText("Create categories")).toBeInTheDocument();
    expect(contributor.getByText("anna")).toBeInTheDocument();
    expect(contributor.getByRole("button", { name: "Delete contributor" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Edit admin" })).not.toBeInTheDocument();

    fireEvent.click(contributor.getByRole("button", { name: "Edit contributor" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Edit contributor" }));

    fireEvent.click(dialog.getByRole("checkbox", { name: "Edit GPS" }));
    fireEvent.click(dialog.getByRole("checkbox", { name: "Create categories" }));
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(written).toEqual([
        [
            "PUT access/roles/id-contributor",
            { name: "contributor", description: "Creates categories", permissions: ["gps:edit"] }
        ]
    ]);
});

test("somebody who is not an admin can look, and change neither", async () => {
    servingAccess({ users });
    mount(GroupAdmin, false);
    mount(RoleAdmin, false);

    await screen.findByRole("table", { name: "Site groups" });
    await screen.findByRole("region", { name: "contributor" });

    expect(screen.queryAllByRole("button")).toEqual([]);
});
