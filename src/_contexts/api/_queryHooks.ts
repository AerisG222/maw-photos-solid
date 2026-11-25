import {
    useInfiniteQuery as useInfiniteQueryBase,
    useQueries as useQueriesBase,
    useQuery as useQueryBase
} from "@tanstack/solid-query";

/*
   solid-query's hooks, with `data` reading as undefined until there is data.

   In solid-query 6 `data` is an async value: reading it before the first answer
   suspends the reader into the nearest `<Loading>` boundary, and reading it on a
   query that is switched off - an admin-only filter, an id not chosen yet -
   suspends it on a promise that never settles. Solid 2 then holds whatever the
   screen last committed, so a page that read one such query sat on its skeleton
   for good, its own data long since fetched.

   Every screen here was written for data that is simply undefined until it
   lands, and decides what to show from `isPending` and `isError`. So the hooks
   the API hooks build their queries with keep that contract: `data` is read only
   once the query has something to give - a success, or a refetch that failed
   over data it already had - and is undefined otherwise. Everything else on the
   result passes through untouched.

   Moving a screen onto `<Loading>` deliberately is a separate change, made one
   region at a time; until then, nothing reads `data` in a way that can hang.
*/

interface QueryState {
    readonly data: unknown;
    readonly isSuccess: boolean;
    readonly isRefetchError: boolean;
}

const hasData = (result: QueryState) => result.isSuccess || result.isRefetchError;

// the library's own result behind a settled one - see `suspending`
const RAW = Symbol("raw query result");

const settled = <T extends object>(result: T): T =>
    new Proxy(result, {
        get: (target, key, receiver) => {
            if (key === RAW) {
                return target;
            }

            if (key === "data") {
                const state = target as unknown as QueryState;

                /*
                   Read plainly. A query being asked again is pending, so Solid
                   holds what derives from it until the answer lands, and a
                   write read alongside it - a filter typed while a favorite
                   refetches the list - waits with it. Where that wait shows,
                   the reader takes the *input* through `latest`, as the people
                   grid does with its name filter.

                   Never `latest` on the data itself, which this once was:
                   Solid's guidance is `latest` on inputs, not on data, because
                   data read that way runs ahead of the rest of the page - and
                   here it fed other queries' keys, the open photo into its
                   faces, a year's list into a category id.

                   Read plainly, a key built from data is pending while that
                   data is asked again, and solid-query reads a new query's
                   options untracked as it sets up, which Solid refuses for a
                   pending value. So whatever creates a query from data reads
                   that data tracked first, under a boundary, and is made only
                   once it has landed - see the inspector's cards.
                */
                return hasData(state) ? state.data : undefined;
            }

            return Reflect.get(target, key, receiver) as unknown;
        }
    });

/*
   Cast once, here: the wrappers return exactly what the library's hooks do,
   with one getter changed, and their overloaded generics cannot be restated
   through a proxy.
*/
const wrap =
    <F extends (...args: never[]) => object>(hook: F) =>
    (...args: Parameters<F>) =>
        settled(hook(...args));

export const useQuery = wrap(useQueryBase) as unknown as typeof useQueryBase;

export const useInfiniteQuery = wrap(
    useInfiniteQueryBase
) as unknown as typeof useInfiniteQueryBase;

/*
   Each entry wrapped through `combine`, which the library runs inside its own
   memo over the row results, so the list's length and order stay reactive.
   A row keeps the same result object for its life, so it keeps the same
   wrapper too.
*/
type QueriesArgs = Parameters<typeof useQueriesBase<unknown[]>>;

const useQueriesSettled = (options: QueriesArgs[0], client?: QueriesArgs[1]) => {
    const wrapped = new WeakMap<object, object>();

    const entry = (result: object) => {
        let proxy = wrapped.get(result);

        if (!proxy) {
            proxy = settled(result);
            wrapped.set(result, proxy);
        }

        return proxy;
    };

    return useQueriesBase<unknown[], object[]>(
        () => ({ ...options(), combine: results => (results as object[]).map(entry) }),
        client
    );
};

export const useQueries = useQueriesSettled as unknown as typeof useQueriesBase;

/*
   A query result for a region that has moved under a QueryBoundary: there,
   reading `data` before the first answer waits for it, and a failure with
   nothing to show throws to the boundary. Read it nowhere else - outside a
   boundary that wait holds the whole screen. A screen that also reads the
   query outside its boundary keeps the settled result for those reads.

   A refetch is pending here as well, which is what lets a boundary's `on`
   bring the skeleton back for a new key - another level of the places tree,
   another year. A region that filters its answer as the reader types takes
   the typed input through `latest`, so the refetch does not hold it.
*/
export const suspending = <T extends { readonly data: unknown }>(result: T): T =>
    ((result as Record<symbol, unknown>)[RAW] as T | undefined) ?? result;

/*
   For a region whose content is read from somewhere other than the queries
   themselves - the media views read a service, which reads the settled
   results. Read in the region's JSX, under a QueryBoundary: it waits until
   every query that is switched on has an answer, and throws the first failure
   to the boundary.

   A query that is switched off is skipped rather than read, because reading
   one waits for good: a category address whose slug matches nothing never
   produces an id, so its category and media are never asked for, and the
   region shows what the service has - nothing - rather than a skeleton.
*/
export const awaitQueries = (
    queries: readonly { readonly data: unknown; readonly isEnabled: boolean }[]
) => {
    for (const query of queries) {
        if (query.isEnabled) {
            void suspending(query).data;
        }
    }
};
