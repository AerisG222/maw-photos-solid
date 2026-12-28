import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { ApiProvider } from "../../_testing/api";
import { id, pendingSignIn, refusal, servingAccess, user } from "../../_testing/access";
import { signedIn } from "../../_testing/auth";
import QueryBoundary from "../../_components/state/QueryBoundary";
import UserAdmin from "./UserAdmin";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const everything = ["category:create", "gps:edit", "user:manage"];

const mount = (permissions = everything) =>
    render(() => (
        <ApiProvider>
            <AuthContext
                value={signedIn({
                    accountStatus: { status: "active", isAdmin: true, permissions }
                })}
            >
                <QueryBoundary errorTitle="Could not load">
                    <UserAdmin />
                </QueryBoundary>
            </AuthContext>
        </ApiProvider>
    ));

const open = async (name: string) => {
    fireEvent.click(await screen.findByRole("button", { name }));

    return within(await screen.findByRole("dialog", { name }));
};

test("lists what everybody can see and do, and finds one by name or address", async () => {
    servingAccess({
        users: [
            user("anna", {
                groupIds: [id("family"), id("annas")],
                roleIds: [id("contributor")],
                invitedBy: { id: id("ben"), name: "ben" }
            }),
            user("ben", { disabledAt: "2026-12-20T12:00:00Z" })
        ]
    });
    mount();

    const table = within(await screen.findByRole("table", { name: "Users" }));

    expect(
        table.getByRole("row", {
            name: /^anna anna@example.test, invited by ben family.*somebody's group contributor$/
        })
    ).toBeInTheDocument();
    expect(table.getByRole("row", { name: /^ben\s*disabled/ })).toHaveTextContent("nothing");

    fireEvent.input(screen.getByPlaceholderText("Find a user"), { target: { value: "BEN@" } });

    expect(table.queryByRole("button", { name: "anna" })).not.toBeInTheDocument();
    expect(table.getByRole("button", { name: "ben" })).toBeInTheDocument();
});

test("lets somebody in with the groups and roles ticked", async () => {
    const written = servingAccess({ users: [user("anna")], pending: [pendingSignIn("cleo")] });
    mount();

    expect(
        await screen.findByRole("heading", { name: "Waiting to be let in (1)" })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve cleo" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Let in cleo" }));

    // an account that can see nothing is an easy mistake to make here
    expect(dialog.getByText(/will be empty for them/)).toBeInTheDocument();
    fireEvent.click(await dialog.findByRole("checkbox", { name: "family" }));
    expect(dialog.queryByText(/will be empty for them/)).not.toBeInTheDocument();
    // it comes with the role
    expect(dialog.getAllByRole("checkbox", { name: "admin" })).toHaveLength(1);

    fireEvent.click(dialog.getByRole("button", { name: "Approve" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(written).toEqual([
        [
            "POST access/pending/approve",
            { externalId: "google-oauth2|cleo", groups: [id("family")], roles: [] }
        ]
    ]);
});

test("a sign-in with somebody's address is a warning, and never chosen for them", async () => {
    const written = servingAccess({
        users: [user("anna"), user("boss", { canManage: false })],
        pending: [pendingSignIn("anna2", { emailUserId: id("anna") })]
    });
    mount();

    expect(await screen.findByText(/anna already has this email address/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve anna2" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add anna2 to an existing user" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Add to an Existing User" }));
    const add = dialog.getByRole("button", { name: "Add" });

    expect(add).toBeDisabled();
    expect(dialog.getAllByRole("option").map(o => o.textContent)).toEqual([
        "Choose a user",
        "anna (anna@example.test)"
    ]);

    fireEvent.change(dialog.getByRole("combobox", { name: "User" }), {
        target: { value: id("anna") }
    });
    fireEvent.click(add);

    await waitFor(() =>
        expect(written).toEqual([
            [
                "POST access/pending/attach",
                { externalId: "google-oauth2|anna2", userId: id("anna") }
            ]
        ])
    );
});

test("somebody turned away is out of the way, and can still be let in", async () => {
    const written = servingAccess({
        users: [],
        pending: [
            pendingSignIn("cleo"),
            pendingSignIn("spam", { rejectedAt: "2026-12-21T12:00:00Z" })
        ]
    });
    mount();

    fireEvent.click(await screen.findByRole("button", { name: "Turn away cleo" }));
    await waitFor(() =>
        expect(written).toEqual([
            ["POST access/pending/reject", { externalId: "google-oauth2|cleo" }]
        ])
    );

    expect(screen.queryByText("turned away")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show those turned away (1)" }));
    expect(screen.getByRole("button", { name: "Approve spam" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn away spam" })).not.toBeInTheDocument();
});

test("saves only what was changed about somebody", async () => {
    const written = servingAccess({ users: [user("anna", { groupIds: [id("family")] })] });
    mount();

    const dialog = await open("anna");
    const save = dialog.getByRole("button", { name: "Save" });

    expect(save).toBeDisabled();
    fireEvent.click(dialog.getByRole("checkbox", { name: "contributor" }));
    fireEvent.click(save);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(written).toEqual([["PUT access/users/id-anna/roles", { roles: [id("contributor")] }]]);
});

test("a refusal says why, and keeps what was ticked", async () => {
    servingAccess({
        users: [user("anna")],
        write: () => refusal(403, "You can not give somebody a role that allows more.")
    });
    mount();

    const dialog = await open("anna");

    fireEvent.click(dialog.getByRole("checkbox", { name: "contributor" }));
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("allows more");
    expect(dialog.getByRole("checkbox", { name: "contributor" })).toBeChecked();
});

test("disables somebody, and says when they were", async () => {
    const written = servingAccess({
        users: [user("anna"), user("ben", { disabledAt: "2026-12-20T12:00:00Z" })]
    });
    mount();

    let dialog = await open("anna");
    fireEvent.click(dialog.getByRole("button", { name: "Disable" }));
    await waitFor(() =>
        expect(written).toEqual([["POST access/users/id-anna/disable", undefined]])
    );
    fireEvent.click(dialog.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    dialog = await open("ben");
    expect(dialog.getByText(/^Disabled .*2026/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Enable" })).toBeInTheDocument();
});

test("somebody out of reach can be looked at and not changed", async () => {
    servingAccess({
        users: [
            user("boss", { canManage: false, isPrimaryAdmin: true, roleIds: [id("admin-role")] })
        ],
        history: [
            {
                id: id("e"),
                created: "2026-12-20T12:00:00Z",
                userName: "somebody",
                action: "user.enable",
                detail: {}
            }
        ]
    });
    mount();

    const dialog = await open("boss");

    expect(dialog.getByText(/primary admin's access can not be changed/)).toBeInTheDocument();
    expect(dialog.getByRole("checkbox", { name: "admin" })).toBeDisabled();
    expect(dialog.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Disable" })).not.toBeInTheDocument();
    expect((await dialog.findByText(/^Enabled/)).closest("li")).toHaveTextContent("By somebody");
});

test("a role allowing more than the reader may do is not theirs to give", async () => {
    servingAccess({ users: [user("anna")] });
    mount(["user:manage", "category:create"]);

    const dialog = await open("anna");

    expect(dialog.getByRole("checkbox", { name: "admin" })).toBeDisabled();
    expect(dialog.getByRole("checkbox", { name: "contributor" })).toBeEnabled();
});

test("sets somebody up, and makes the link they get in with", async () => {
    const users = [user("anna")];
    const written = servingAccess({
        users,
        write: path => {
            if (path === "access/users") {
                users.push(user("gran"));

                return id("gran");
            }

            return path.endsWith("sign-in-link")
                ? { token: "t0ken", expires: "2027-01-03T12:00:00Z" }
                : undefined;
        }
    });
    mount();

    fireEvent.click(await screen.findByRole("button", { name: "Add a user" }));

    let dialog = within(await screen.findByRole("dialog", { name: "Add a User" }));

    expect(dialog.getByRole("button", { name: "Add" })).toBeDisabled();
    fireEvent.input(dialog.getByLabelText("Name"), { target: { value: " gran " } });
    fireEvent.input(dialog.getByLabelText("Email address"), {
        target: { value: "gran@example.test" }
    });
    fireEvent.click(dialog.getByRole("checkbox", { name: "family" }));
    fireEvent.click(dialog.getByRole("button", { name: "Add" }));

    dialog = within(await screen.findByRole("dialog", { name: "gran" }));
    fireEvent.click(await dialog.findByRole("button", { name: "Make a sign-in link" }));

    // after the #, which is not sent to any server
    expect(await dialog.findByRole("textbox", { name: "Sign-in link" })).toHaveValue(
        `${window.location.origin}/auth/add-sign-in#t0ken`
    );
    expect(written).toEqual([
        [
            "POST access/users",
            { name: "gran", email: "gran@example.test", groups: [id("family")], roles: [] }
        ],
        ["POST access/users/id-gran/sign-in-link", undefined]
    ]);
});

test("says what is known about each way to sign in, and copies its id", async () => {
    const copied = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText: copied } });
    servingAccess({
        users: [
            user("anna", {
                signIns: [
                    pendingSignIn("anna", { name: "Anna A", isConfirmed: true }),
                    pendingSignIn("work", { emailVerified: false, isConfirmed: false })
                ]
            })
        ]
    });
    mount();

    const dialog = await open("anna");
    const [first, second] = within(
        dialog.getByRole("region", { name: "Signs in with" })
    ).getAllByRole("listitem");

    expect(first).toHaveTextContent(/anna@example.test, with Google.*Anna A - google-oauth2\|anna/);
    expect(first).not.toHaveTextContent(/not verified|not yet confirmed/);
    expect(second).toHaveTextContent(/work@example.test \(not verified\).*not yet confirmed/);

    fireEvent.click(
        dialog.getByRole("button", { name: "Copy the id of anna@example.test, with Google" })
    );
    await waitFor(() => expect(first).toHaveTextContent("Copied"));
    expect(copied).toHaveBeenCalledWith("google-oauth2|anna");
    expect(second).not.toHaveTextContent("Copied");
});

test("asks before taking away a way to sign in", async () => {
    const written = servingAccess({ users: [user("anna", { signIns: [pendingSignIn("anna")] })] });
    mount();

    const dialog = await open("anna");

    fireEvent.click(dialog.getByRole("button", { name: "Remove anna@example.test, with Google" }));
    expect(written).toEqual([]);
    fireEvent.click(
        dialog.getByRole("button", { name: "Really remove anna@example.test, with Google" })
    );
    await waitFor(() =>
        expect(written).toEqual([
            ["POST access/users/id-anna/sign-ins/remove", { externalId: "google-oauth2|anna" }]
        ])
    );
});

// it opens before the list with them in it has come back
test("opens somebody just added with the groups they were given", async () => {
    const users = [user("anna")];
    const written = servingAccess({
        users,
        write: path => {
            if (path === "access/users") {
                setTimeout(() => users.push(user("gran", { groupIds: [id("family")] })), 0);

                return id("gran");
            }
        }
    });
    const answer = globalThis.fetch;

    vi.stubGlobal("fetch", async (...args: Parameters<typeof fetch>) => {
        if (written.length > 0) {
            await new Promise(resolve => setTimeout(resolve, 30));
        }

        return answer(...args);
    });
    mount();

    fireEvent.click(await screen.findByRole("button", { name: "Add a user" }));

    let dialog = within(await screen.findByRole("dialog", { name: "Add a User" }));

    fireEvent.input(dialog.getByLabelText("Name"), { target: { value: "gran" } });
    fireEvent.input(dialog.getByLabelText("Email address"), {
        target: { value: "g@example.test" }
    });
    fireEvent.click(dialog.getByRole("checkbox", { name: "family" }));
    fireEvent.click(dialog.getByRole("button", { name: "Add" }));

    dialog = within(await screen.findByRole("dialog", { name: "gran" }));

    const family = dialog.getByRole("checkbox", { name: "family" });
    const save = dialog.getByRole("button", { name: "Save" });

    expect(family).toBeChecked();
    expect(save).toBeDisabled();
    fireEvent.click(family);
    expect(family).not.toBeChecked();
    expect(save).toBeEnabled();
    expect(dialog.getByText("Cancel")).toBeInTheDocument();
    fireEvent.click(family);
    expect(save).toBeDisabled();
    expect(dialog.getByText("Close")).toBeInTheDocument();
});
