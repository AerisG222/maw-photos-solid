import { ParentComponent, untrack } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { vi } from "vitest";

import { AuthContext } from "../_contexts/AuthContext";
import { signedIn } from "./auth";

/*
   The API as a test sees it: the real queries and mutations, answered at the
   network.

   Screens read the API through plain hooks that call `fetch`, so faking it here
   leaves everything between the screen and the wire - keys, fetches, cache
   writes, invalidation - the code that ships. `answer` is handed the request's
   path below the API root (`categories/2020`, `persons/…/favorite`) with its
   query string, and the request itself, and returns the body to answer with,
   a promise of one, or a whole `Response` for a failure.

   Returns the requests made, as `METHOD path`, for tests about what was asked.
*/
export const answering = (
    answer: (path: string, init: RequestInit | undefined) => unknown
): string[] => {
    const asked: string[] = [];

    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
        const url =
            typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const path = url.replace(/^.*?\/api\/v1\//, "");

        asked.push(`${init?.method ?? "GET"} ${path}`);

        const body = await answer(path, init);

        return body instanceof Response
            ? body
            : new Response(JSON.stringify(body ?? null), { status: 200 });
    });

    return asked;
};

// a failed request, as the API would send it
export const failure = (status = 500) => new Response("", { status });

/*
   A cache of its own for each test, without the app's retries - a test that
   answers with a failure means that failure, not the third attempt at it.
*/
export const testQueryClient = () =>
    new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
    });

// what every hook reading the API needs above it: a cache, and somebody signed in
export const ApiProvider: ParentComponent<{ client?: QueryClient }> = props => {
    // made here, once: written in the JSX, every read of the prop would make another
    const client = untrack(() => props.client) ?? testQueryClient();

    return (
        <QueryClientProvider client={client}>
            <AuthContext value={signedIn()}>{props.children}</AuthContext>
        </QueryClientProvider>
    );
};
