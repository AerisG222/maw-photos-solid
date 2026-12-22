import { useContext } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

const handleRedirectCallback = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>());

vi.mock("@auth0/auth0-spa-js", () => ({
    createAuth0Client: () =>
        Promise.resolve({
            handleRedirectCallback,
            isAuthenticated: () => Promise.resolve(true),
            getUser: () => Promise.resolve({ name: "someone" }),
            getTokenSilently: () => Promise.resolve("token")
        })
}));

vi.mock("./assetSession", () => ({
    createAssetSession: () => ({ start: () => Promise.resolve(), stop: () => Promise.resolve() })
}));

// the account the api answers with, without the api
vi.mock("./api/_configQueries", () => ({
    accountStatusQueryOptions: () => ({
        queryKey: ["auth", "account-status"],
        queryFn: () => Promise.resolve({ isAdmin: true })
    })
}));

import AppErrorBoundary from "../_components/error/AppErrorBoundary";
import { AuthProvider, AuthContext } from "./AuthContext";

afterEach(() => {
    cleanup();
    window.history.replaceState(undefined, "", "/");
    handleRedirectCallback.mockReset();
    vi.restoreAllMocks();
});

const Probe = () => {
    const [auth] = useContext(AuthContext);

    return (
        <span data-testid="who">
            {auth.isLoggedIn ? "in" : "out"} {auth.accountStatus?.isAdmin ? "admin" : "not yet"}
        </span>
    );
};

describe("the signed-in account", () => {
    test("is the api's answer, read from its query once signed in", async () => {
        render(() => (
            <QueryClientProvider client={new QueryClient()}>
                <AuthProvider>
                    <Probe />
                </AuthProvider>
            </QueryClientProvider>
        ));

        expect(await screen.findByText("in admin")).toBeInTheDocument();
    });
});

describe("coming back from the sign-in page", () => {
    const reload = vi.fn();

    const mount = () =>
        render(() => (
            <AppErrorBoundary title="could not start" onRetry={reload}>
                <QueryClientProvider client={new QueryClient()}>
                    <AuthProvider>
                        <Probe />
                    </AuthProvider>
                </QueryClientProvider>
            </AppErrorBoundary>
        ));

    test("goes on to where the reader was headed", async () => {
        window.history.replaceState(undefined, "", "/?code=c&state=s");
        handleRedirectCallback.mockResolvedValue({ appState: { returnTo: "/places" } });
        mount();

        expect(await screen.findByText("in admin")).toBeInTheDocument();
        expect(window.location.pathname + window.location.search).toBe("/places");
    });

    /*
       Unhandled, a refusal looked like nobody being signed in, and the app sent
       the reader straight back to be refused again, without end.
    */
    test("refused, stops and says so, and can be tried again", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        window.history.replaceState(undefined, "", "/?error=access_denied&state=s");
        handleRedirectCallback.mockRejectedValue(new Error("access denied"));
        mount();

        expect(await screen.findByText("could not start")).toBeInTheDocument();
        expect(window.location.search).toBe("");

        // Try Again loads the page again, which starts over from a clean address
        fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
        expect(reload).toHaveBeenCalledOnce();

        cleanup();
        mount();
        expect(await screen.findByText("in admin")).toBeInTheDocument();
        expect(handleRedirectCallback).toHaveBeenCalledOnce();
    });
});
