import { useContext } from "solid-js";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock("@auth0/auth0-spa-js", () => ({
    createAuth0Client: () =>
        Promise.resolve({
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

import { AuthProvider, AuthContext } from "./AuthContext";

afterEach(cleanup);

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
