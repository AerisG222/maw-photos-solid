import { createMemoryHistory, createRouter } from "@tanstack/solid-router";
import { afterEach, expect, test, vi } from "vitest";

import { routeTree } from "../_router/routeTree";
import { parseSearch, stringifySearch } from "../_router/search";
import { answering, failure, testQueryClient } from "../_testing/api";

afterEach(() => vi.unstubAllGlobals());

const visit = async (href: string, status: unknown, signedIn = true) => {
    const asked = answering(path => (path === "auth/account-status" ? status : {}));
    const login = vi.fn(() => Promise.resolve());

    const router = createRouter({
        routeTree,
        context: {
            queryClient: testQueryClient(),
            getToken: () => Promise.resolve(signedIn ? "a-token" : undefined),
            isLoggedIn: () => signedIn,
            login
        },
        history: createMemoryHistory({ initialEntries: [href] }),
        parseSearch,
        stringifySearch
    });

    const loading = router.load();

    // signed out, the guard never settles - the browser is on its way to sign in
    await (signedIn ? loading : vi.waitFor(() => expect(login).toHaveBeenCalled()));

    return { path: router.state.location.pathname, asked, login };
};

test("the area opens on the data summary for an admin", async () => {
    expect((await visit("/admin", { isAdmin: true })).path).toBe("/admin/data");
});

test("anybody else is sent to the categories, and nothing is asked for them", async () => {
    const { path, asked } = await visit("/admin/data", { isAdmin: false });

    expect(path).toMatch(/^\/categories/);
    expect(asked).not.toContain("GET stats/admin");
});

test("not knowing whether they are an admin is not being one", async () => {
    expect((await visit("/admin/data", failure())).path).toMatch(/^\/categories/);
});

test("signed out, it goes to sign in and comes back", async () => {
    expect((await visit("/admin/data", undefined, false)).login).toHaveBeenCalledWith(
        "/admin/data"
    );
});

test("the landmark review's old address, in the settings, still finds it", async () => {
    expect((await visit("/settings/landmarks", { isAdmin: true })).path).toBe("/admin/landmarks");
    expect((await visit("/settings/landmarks", { isAdmin: false })).path).toMatch(/^\/categories/);
});

test("somebody who manages users has those pages, and no others", async () => {
    const manager = { isAdmin: false, permissions: ["user:manage"] };

    expect((await visit("/admin", manager)).path).toBe("/admin/users");
    expect((await visit("/admin/groups", manager)).path).toBe("/admin/groups");
    expect((await visit("/admin/data", manager)).path).toMatch(/^\/categories/);
});

test.each([
    ["gps:edit", "/admin/gps-overrides"],
    ["place:edit", "/admin/landmarks"]
])("%s opens its own page and no other", async (permission, own) => {
    const editor = { isAdmin: false, permissions: [permission] };

    expect((await visit("/admin", editor)).path).toBe(own);

    for (const page of ["data", "landmarks", "gps-overrides", "users", "groups", "roles"]) {
        const path = `/admin/${page}`;

        expect((await visit(path, editor)).path).toMatch(path === own ? own : /^\/categories/);
    }
});

test("a permission with no page here opens nothing", async () => {
    const editor = { isAdmin: false, permissions: ["category:edit", "category:share"] };

    expect((await visit("/admin", editor)).path).toMatch(/^\/categories/);
    expect((await visit("/admin/users", editor)).path).toMatch(/^\/categories/);
});
