import {
    useInfiniteQuery as useInfiniteQueryBase,
    useQueries as useQueriesBase,
    useQuery as useQueryBase
} from "@tanstack/solid-query";
import { latest } from "solid-js";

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
   the contexts build their queries with keep that contract: `data` is read only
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
   boundary that wait holds the whole screen.

   Read through `latest`, so a refetch holds nothing. Read plainly, a query
   being asked again is pending, and Solid holds any write whose readers
   depend on it until the answer lands: favoriting somebody refetches the
   people, and typing in the name filter meanwhile did nothing until it had.
   The region shows what it has, and the new answer when it comes.
*/
export const suspending = <T extends { readonly data: unknown }>(result: T): T => {
    const raw = ((result as Record<symbol, unknown>)[RAW] as T | undefined) ?? result;

    return new Proxy(raw, {
        get: (target, key, receiver) =>
            key === "data"
                ? latest(() => target.data)
                : (Reflect.get(target, key, receiver) as unknown)
    });
};
