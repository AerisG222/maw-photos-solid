import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../_contexts/AuthContext";
import { ApiProvider, answering } from "../_testing/api";
import { refusal } from "../_testing/access";
import { signedIn } from "../_testing/auth";
import { WithRouter } from "../_router/testing";
import AddSignIn from "./AddSignIn";
import { SignInToken, dropSignInToken, keepSignInToken, readSignInToken } from "./signInToken";

afterEach(() => {
    cleanup();
    dropSignInToken();
    vi.unstubAllGlobals();
});

const mount = (state: object, token?: SignInToken) => {
    const login = vi.fn(() => Promise.resolve());
    const [auth, actions] = signedIn({
        user: { email: "gran@example.test", sub: "google-oauth2|1" },
        accountStatus: { status: "inactive", isAdmin: false },
        ...state
    });

    if (token) {
        keepSignInToken(token);
    }

    render(() => (
        <ApiProvider>
            <AuthContext value={[auth, { ...actions, login }]}>
                <WithRouter>
                    <AddSignIn />
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return login;
};

const link: SignInToken = { kind: "link", token: "abc" };

test("names both accounts, and adds only when told to", async () => {
    const sent: unknown[] = [];

    answering((path, init) => {
        sent.push([path, JSON.parse(init!.body as string)]);

        return path.endsWith("preview") ? "Gran" : new Response(null, { status: 204 });
    });
    mount({}, link);

    fireEvent.click(await screen.findByRole("button", { name: "Yes, add it" }));

    expect(await screen.findByText(/^Done/)).toHaveTextContent(
        "gran@example.test (Google) signs in to Gran's account"
    );
    expect(sent.slice(0, 2)).toEqual([
        ["auth/sign-ins/preview", link],
        ["auth/sign-ins/complete", link]
    ]);
    expect(readSignInToken()).toBeUndefined();
});

test("somebody not signed in is sent to, and keeps their link", () => {
    const asked = answering(() => null);
    const login = mount({ isLoggedIn: false, accountStatus: undefined }, link);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(login).toHaveBeenCalledWith("/auth/add-sign-in", { again: false });
    expect(readSignInToken()).toEqual(link);
    expect(asked).toEqual([]);
});

test("an account that already belongs to somebody can not be added", () => {
    const asked = answering(() => null);
    const login = mount({ accountStatus: { status: "active", isAdmin: false } }, link);

    fireEvent.click(screen.getByRole("button", { name: "Sign in with another account" }));

    expect(login).toHaveBeenCalledWith("/auth/add-sign-in", { again: true });
    expect(asked).toEqual([]);
});

test("a link that no longer works says so", async () => {
    answering(() => refusal(410, "This has already been used, or is too old."));
    mount({}, link);

    expect(await screen.findByRole("alert")).toHaveTextContent("already been used");
    expect(screen.queryByRole("button", { name: "Yes, add it" })).not.toBeInTheDocument();
});

test("without a link there is nothing to do", () => {
    mount({});

    expect(screen.getByText(/nothing to add here/)).toBeInTheDocument();
});
