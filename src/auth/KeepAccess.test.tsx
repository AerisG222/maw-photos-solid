import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../_contexts/AuthContext";
import { id, refusal } from "../_testing/access";
import { ApiProvider, answering, failure } from "../_testing/api";
import { signedIn } from "../_testing/auth";
import { WithRouter } from "../_router/testing";
import KeepAccess from "./KeepAccess";
import { buildKeepAccessLink, readKeepAccessToken, takeKeepAccessLink } from "./keepAccessToken";

afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    window.history.replaceState(undefined, "", "/");
    vi.unstubAllGlobals();
});

interface Answers {
    canJoin?: boolean;
    open?: () => unknown;
    join?: () => unknown;
    hasAccess?: boolean;
}

const serving = ({
    canJoin = true,
    open = () => ({ id: id("link"), expiresInSeconds: 3600 }),
    join = () => new Response(null, { status: 204 }),
    hasAccess = false
}: Answers = {}) =>
    answering(path => {
        switch (path) {
            case "shared":
                return open();
            case "share-links/access":
                return hasAccess
                    ? { hasAccess, year: 2027, slug: "hike" }
                    : { hasAccess, year: null, slug: null };
            case "share-links/join":
                return join();
            default:
                return { name: "Hike", effectiveDate: "2027-07-04", canJoin, media: [] };
        }
    });

const mount = (state: object = {}, token: string | undefined = "abc") => {
    const login = vi.fn(() => Promise.resolve());
    const [auth, actions] = signedIn({
        user: { email: "max@example.test", sub: "google-oauth2|1" },
        accountStatus: { status: "inactive", isAdmin: false },
        ...state
    });

    if (token) {
        window.history.replaceState(undefined, "", new URL(buildKeepAccessLink(token)));
        takeKeepAccessLink();
    }

    render(() => (
        <ApiProvider>
            <AuthContext value={[auth, { ...actions, login }]}>
                <WithRouter>
                    <KeepAccess />
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return login;
};

test("says what is kept before anybody signs in, and comes back afterwards", async () => {
    serving();

    const login = mount({ isLoggedIn: false, user: undefined, accountStatus: undefined });

    expect(await screen.findByText("Hike")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the photos and videos" })).toHaveAttribute(
        "href",
        `${window.location.origin}/shared#abc`
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(login).toHaveBeenCalledWith("/auth/keep-access", { again: false });
    expect(readKeepAccessToken()).toBe("abc");
    expect(window.location.hash).toBe("");
});

test("joins only when told to, saying who will know", async () => {
    const asked = serving();

    mount();
    expect(await screen.findByText("max@example.test (Google)")).toBeInTheDocument();
    expect(screen.getByText(/will see your name and email address/)).toBeInTheDocument();
    expect(asked).not.toContain("POST share-links/join");

    fireEvent.click(screen.getByRole("button", { name: "Keep access" }));

    expect(
        await screen.findByRole("link", { name: "Go to the photos and videos" })
    ).toBeInTheDocument();
    expect(asked).toContain("POST share-links/join");
    expect(readKeepAccessToken()).toBeUndefined();
});

test("somebody who has it already is recognized, and taken there", async () => {
    const asked = serving({ hasAccess: true });

    mount({
        user: { name: "Max", email: "max@example.test", sub: "google-oauth2|1" },
        accountStatus: { status: "active", isAdmin: false }
    });

    expect(await screen.findByText("Welcome back, Max!")).toBeInTheDocument();
    expect(screen.getByText(/already have access/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the photos and videos" })).toHaveAttribute(
        "href",
        "/categories/2027/hike/grid"
    );
    expect(screen.queryByRole("button", { name: "Keep access" })).not.toBeInTheDocument();
    expect(asked).not.toContain("POST share-links/join");
});

test("somebody known who does not have it is greeted, and a stranger is not", async () => {
    serving();
    mount({ accountStatus: { status: "active", isAdmin: false } });
    expect(await screen.findByRole("button", { name: "Keep access" })).toBeInTheDocument();
    expect(screen.getByText(/Welcome back/)).toBeInTheDocument();
    cleanup();

    serving();
    mount();
    expect(await screen.findByRole("button", { name: "Keep access" })).toBeInTheDocument();
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument();
});

test("refused, it can be tried with another account", async () => {
    serving({ join: () => refusal(403, "This account can not be given access.") });

    const login = mount();

    fireEvent.click(await screen.findByRole("button", { name: "Keep access" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("can not be given access");

    fireEvent.click(screen.getByRole("button", { name: "Use another account" }));
    expect(login).toHaveBeenCalledWith("/auth/keep-access", { again: true });
});

test("a link that is only for looking, or no longer works, says so", async () => {
    serving({ canJoin: false });
    mount();
    expect(await screen.findByRole("alert")).toHaveTextContent("only for looking");
    expect(screen.queryByRole("button", { name: "Keep access" })).not.toBeInTheDocument();
    cleanup();

    serving({ open: () => failure(404) });
    mount();
    expect(await screen.findByRole("alert")).toHaveTextContent("no longer works");
});

test("without a link there is nothing to ask", () => {
    const asked = serving();

    mount({}, "");

    expect(screen.getByText(/nothing here to keep/)).toBeInTheDocument();
    expect(asked).toEqual([]);
});
