import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../_contexts/AuthContext";
import { refusal } from "../_testing/access";
import { ApiProvider, answering } from "../_testing/api";
import { signedIn } from "../_testing/auth";
import { WithRouter } from "../_router/testing";
import Invitation from "./Invitation";
import { buildInvitationLink, readInvitationToken, takeInvitationLink } from "./invitationToken";

afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    window.history.replaceState(undefined, "", "/");
    vi.unstubAllGlobals();
});

const preview = {
    invitedBy: "Anna",
    groupName: "hiking friends",
    hasPhotos: true,
    isForOneAddress: false
};

const mount = (state: object = {}, token: string | undefined = "abc") => {
    const login = vi.fn(() => Promise.resolve());
    const [auth, actions] = signedIn({
        user: { email: "max@example.test", sub: "google-oauth2|1" },
        accountStatus: { status: "inactive", isAdmin: false },
        ...state
    });

    if (token) {
        window.history.replaceState(undefined, "", new URL(buildInvitationLink(token)));
        takeInvitationLink();
    }

    render(() => (
        <ApiProvider>
            <AuthContext value={[auth, { ...actions, login }]}>
                <WithRouter>
                    <Invitation />
                </WithRouter>
            </AuthContext>
        </ApiProvider>
    ));

    return login;
};

test("says who is asking before anybody signs in, and comes back afterwards", async () => {
    const headers: unknown[] = [];

    answering((_path, init) => {
        headers.push(new Headers(init?.headers).get("Authorization"));

        return preview;
    });

    const login = mount({ isLoggedIn: false, user: undefined, accountStatus: undefined });

    expect(await screen.findByText("Anna")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(login).toHaveBeenCalledWith("/auth/invitation", { again: false });
    expect(readInvitationToken()).toBe("abc");
    // nobody to be, yet
    expect(headers).toEqual([null]);
});

test("joins only when told to, once, and then leads to the photos", async () => {
    const asked = answering(path =>
        path.endsWith("preview") ? preview : new Response(null, { status: 204 })
    );

    mount();
    expect(await screen.findByText("max@example.test (Google)")).toBeInTheDocument();
    expect(asked).toEqual(["POST invitations/preview"]);

    fireEvent.click(screen.getByRole("button", { name: "Accept" }));

    expect(
        await screen.findByRole("link", { name: "Go to the photos and videos" })
    ).toBeInTheDocument();
    expect(readInvitationToken()).toBeUndefined();
    // looking at it again would say that it no longer works
    expect(asked.filter(a => a.endsWith("preview"))).toHaveLength(1);
});

test("somebody with nothing to see yet is told so", async () => {
    answering(path =>
        path.endsWith("preview")
            ? { ...preview, groupName: null, hasPhotos: false }
            : new Response(null, { status: 204 })
    );
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

    expect(await screen.findByText(/has not shared anything with you yet/)).toBeInTheDocument();
});

test("refused, it can be tried with another account", async () => {
    answering(path =>
        path.endsWith("preview") ? preview : refusal(409, "This is for another email address.")
    );

    const login = mount();

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("another email address");

    fireEvent.click(screen.getByRole("button", { name: "Use another account" }));
    expect(login).toHaveBeenCalledWith("/auth/invitation", { again: true });
    expect(readInvitationToken()).toBe("abc");
});

test("a link that no longer works says so", async () => {
    answering(() => refusal(410, "This has already been used, or is too old."));
    mount();

    expect(await screen.findByRole("alert")).toHaveTextContent("already been used");
    expect(screen.queryByRole("button", { name: "Accept" })).not.toBeInTheDocument();
});

test("without a link there is nothing to ask", () => {
    const asked = answering(() => null);

    mount({}, "");

    expect(screen.getByText(/There is no invitation here/)).toBeInTheDocument();
    expect(asked).toEqual([]);
});
