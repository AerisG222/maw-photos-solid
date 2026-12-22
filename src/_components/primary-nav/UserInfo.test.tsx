import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { AnyRoute, createRoute } from "@tanstack/solid-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import { TestRouter, WithRouter } from "../../_router/testing";
import { signedIn } from "../../_testing/auth";
import { atWidth } from "../../_testing/breakpoints";

import UserInfo from "./UserInfo";

beforeEach(() => {
    atWidth(1200);
    // jsdom has no layout, so nothing to scroll - the menu asks as it opens
    Element.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    window.history.replaceState({}, "", "/");
});

const page = (root: AnyRoute, path: string, component: () => unknown) =>
    createRoute({ getParentRoute: () => root, path, component: component as never });

/*
   It opened on hover alone, over something that could not take focus, so there
   was no way to log out from the keyboard.
*/
test("logging out can be done from the keyboard", async () => {
    render(() => (
        <AuthContext value={signedIn({ user: { given_name: "Ann" } })}>
            <MediaBreakpointProvider>
                {/* the real routes, which gives the menu's own its address */}
                <WithRouter>
                    <TestRouter
                        routes={root => [
                            page(root, "/", () => <UserInfo showTitle={false} />),
                            page(root, "/auth/logout", () => <p>the way out</p>)
                        ]}
                    />
                </WithRouter>
            </MediaBreakpointProvider>
        </AuthContext>
    ));

    const account = await screen.findByRole("button", { name: "Ann - Account" });

    account.focus();
    expect(document.activeElement).toBe(account);

    fireEvent.keyDown(account, { key: "Enter" });

    const logout = await screen.findByRole("menuitem", { name: "Logout" });

    await vi.waitFor(() => expect(document.activeElement).toBe(logout));
    fireEvent.keyDown(logout, { key: "Enter" });

    expect(await screen.findByText("the way out")).toBeTruthy();
});
