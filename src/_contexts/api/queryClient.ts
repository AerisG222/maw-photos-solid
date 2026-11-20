import { QueryClient } from "@tanstack/solid-query";

import { ApiError } from "./ApiError";

/*
   Made once, above the router rather than inside the screens it serves, so that
   a route's loader can warm the same cache the screen then reads.
*/
export const createAppQueryClient = () =>
    new QueryClient({
        defaultOptions: {
            queries: {
                /*
                   The default is three blind retries with backoff, so a 401 or
                   404 made the user wait through several pointless round trips
                   before anything could be shown. A 4xx reflects the request
                   itself and will not resolve on its own - surface it at once,
                   and keep retrying only the transient cases.
                */
                retry: (failureCount, error) =>
                    error instanceof ApiError && error.isClientError ? false : failureCount < 2,

                /*
                   The default is zero, which means every query refetches the
                   moment a component mounts - so stepping from a grid to the
                   map and back fetched the whole category twice more, for data
                   that had not moved.

                   Safe because nothing here relies on that refetch to stay
                   correct: every mutation invalidates or writes through on
                   success, so a favorite, a rename or a new cover updates the
                   cache directly. This only decides how long an untouched
                   answer is trusted between visits.

                   A minute is conservative. The listings behind it change when
                   somebody uploads, which is out of band and rare; the figure
                   could be raised a long way before anybody noticed, and the
                   queries that want something different already say so.
                */
                /*
                   Nothing to say about refetches keeping their objects: Solid
                   Query 6 serves each query's data as a store that every answer
                   is reconciled into, matching items by `id` by default, so the
                   tiles drawn from unchanged items stay put. Under Solid Query 5
                   that took a hand-written structural share here.
                */
                staleTime: 60 * 1000,

                /*
                   A stopgap, to come out before the Solid 2 work is done -
                   see "Open before merge" in docs/solid2-migration-plan.md.
                   Coming back to the tab refetched everything stale at once,
                   and on Solid 2 a query keyed by a value read through
                   `latest` from another query, both asked again together,
                   left the screen holding for good: the open photo's faces
                   and the category's media did, and Next addressed the next
                   photo but never drew it.
                */
                refetchOnWindowFocus: false
            },
            // a write should never be replayed automatically
            mutations: { retry: false }
        }
    });
