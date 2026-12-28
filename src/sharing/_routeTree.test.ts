import { QueryClient } from "@tanstack/solid-query";
import { createMemoryHistory, createRouter } from "@tanstack/solid-router";
import { expect, test } from "vitest";

import { routeTree } from "../_router/routeTree";

test("opens on the groups", async () => {
    const router = createRouter({
        routeTree,
        context: {
            queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
            getToken: () => Promise.resolve("a-token"),
            isLoggedIn: () => true,
            login: () => Promise.resolve()
        },
        history: createMemoryHistory({ initialEntries: ["/sharing"] })
    });

    await router.load();

    expect(router.state.location.pathname).toBe("/sharing/groups");
});
