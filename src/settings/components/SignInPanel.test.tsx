import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { OwnSignIn } from "../../_models/Access";
import { WithRouter } from "../../_router/testing";
import { dropSignInToken, readSignInToken } from "../../auth/signInToken";
import { ApiProvider, answering } from "../../_testing/api";
import { refusal } from "../../_testing/access";
import { signedIn } from "../../_testing/auth";
import { ownSignIn } from "../../_testing/signIns";
import QueryBoundary from "../../_components/state/QueryBoundary";
import SignInPanel from "./SignInPanel";

afterEach(() => {
    cleanup();
    dropSignInToken();
    vi.unstubAllGlobals();
});

const mount = (
    signIns: OwnSignIn[],
    hasSignedInAgain: boolean,
    write: () => unknown = () => null
) => {
    const login = vi.fn(() => Promise.resolve());
    const [auth, actions] = signedIn({ accountStatus: { status: "active", isAdmin: false } });
    const sent: unknown[] = [];

    answering((path, init) => {
        if (init?.method === "POST") {
            sent.push([path, JSON.parse(init.body as string)]);

            return write();
        }

        return signIns;
    });

    render(() => (
        <ApiProvider>
            <AuthContext value={[auth, { ...actions, login }]}>
                <WithRouter>
                    <QueryBoundary errorTitle="x">
                        <SignInPanel hasSignedInAgain={hasSignedInAgain} />
                    </QueryBoundary>
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return { login, sent };
};

const mine = ownSignIn("anna", { isCurrent: true });

test("adding another starts with signing in again", async () => {
    const { login, sent } = mount([mine], false);

    fireEvent.click(await screen.findByRole("button", { name: "Sign in again" }));

    expect(login).toHaveBeenCalledWith("/settings/sign-in?add=true", { again: true });
    expect(sent).toEqual([]);
    // the only one there is
    expect(screen.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
});

test("and goes on to the other account, with the code kept here", async () => {
    const { login, sent } = mount([mine], true, () => "c0de");

    fireEvent.click(await screen.findByRole("button", { name: "Sign in with the account to add" }));

    await waitFor(() => expect(login).toHaveBeenCalledWith("/auth/add-sign-in", { again: true }));
    expect(sent).toEqual([["auth/sign-ins/start", { idToken: "id-token" }]]);
    expect(readSignInToken()).toEqual({ kind: "code", token: "c0de" });
});

test("signed in too long ago, starts over", async () => {
    const { login } = mount([mine], true, () => refusal(403, "Please sign in again first."));

    fireEvent.click(await screen.findByRole("button", { name: "Sign in with the account to add" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("sign in again");
    expect(screen.getByRole("button", { name: "Sign in again" })).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
    expect(readSignInToken()).toBeUndefined();
});

test("removes one, once asked", async () => {
    const { sent } = mount(
        [mine, ownSignIn("old")],
        false,
        () => new Response(null, { status: 204 })
    );

    fireEvent.click(
        await screen.findByRole("button", { name: "Remove old@example.test (Google)" })
    );
    expect(sent).toEqual([]);

    const dialog = within(await screen.findByRole("alertdialog"));

    fireEvent.click(dialog.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
        expect(sent).toEqual([["auth/sign-ins/remove", { externalId: "google-oauth2|old" }]])
    );
});

test("one not confirmed yet can only remove itself", async () => {
    mount([ownSignIn("anna"), ownSignIn("other", { isCurrent: true, isConfirmed: false })], false);

    expect(await screen.findByText(/confirm it there first/)).toBeInTheDocument();
    expect(screen.getAllByRole("button").map(b => b.getAttribute("aria-label"))).toEqual([
        "Remove other@example.test (Google)"
    ]);
});
