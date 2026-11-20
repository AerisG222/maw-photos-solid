import { cleanup, render, waitFor } from "@solidjs/testing-library";
import { createSignal, useContext } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { AuthContext } from "../AuthContext";
import { CategoriesContext, CategoriesProvider } from "./CategoriesContext";
import { MediaContext, MediaProvider } from "./MediaContext";
import { Uuid } from "../../_models/Uuid";
import { signedIn } from "../../_testing/auth";

/*
   A query whose key comes from an accessor asks for exactly what that key
   names.

   The fetch is run by the query library, later, outside anything Solid
   tracks - so it must not read the accessor again there. It used to: Solid
   reports such a read (STRICT_READ_UNTRACKED), which fails the test, and in
   principle the fetch could ask for a newer value than its key. Each query
   below now reads its accessor once, where the key is made.
*/

const ID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301" as Uuid;

const asked: string[] = [];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    asked.length = 0;
});

const answering = (body: unknown) =>
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
        asked.push(
            typeof input === "string" ? input : input instanceof URL ? input.href : input.url
        );

        return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    });

/*
   Each accessor is a signal, as the app's are - the search box's store, the
   address. A plain function reads nothing reactive, so Solid would have
   nothing to report and the old fetch would pass.
*/
const signal = <T,>(value: T) => {
    const [read] = createSignal<T>(() => value);

    return read;
};

const mount = (ask: () => void) => {
    const Probe = () => {
        ask();

        return null;
    };

    render(() => (
        <QueryClientProvider client={new QueryClient()}>
            <AuthContext value={signedIn()}>
                <CategoriesProvider>
                    <MediaProvider>
                        <Probe />
                    </MediaProvider>
                </CategoriesProvider>
            </AuthContext>
        </QueryClientProvider>
    ));
};

const askedFor = async (fragment: string) =>
    waitFor(() => expect(asked.some(url => url.includes(fragment))).toBe(true));

describe("a query keyed by an accessor", () => {
    test("searching categories asks for the term and filters", async () => {
        answering({ results: [], hasMoreResults: false, nextOffset: 0 });

        mount(() => {
            useContext(CategoriesContext).categorySearchQuery(signal("beach"), signal({ f: true }));
        });

        await askedFor("categories/search?s=beach&o=0&f=true");
    });

    test("a year's categories without GPS asks for that year", async () => {
        answering([]);

        mount(() => {
            useContext(CategoriesContext).categoriesWithoutGpsForYearQuery(signal(2019));
        });

        await askedFor("2019");
    });

    test("a category's roles asks for that category", async () => {
        answering([]);

        mount(() => {
            useContext(CategoriesContext).categoryRolesQuery(signal<Uuid | undefined>(ID));
        });

        await askedFor(ID);
    });

    test("a photo asks for that photo", async () => {
        answering({});

        mount(() => {
            useContext(MediaContext).mediaQuery(signal<Uuid>(ID));
        });

        await askedFor(ID);
    });

    test("a category's restricted photos asks for that category", async () => {
        answering([]);

        mount(() => {
            useContext(MediaContext).categoryRestrictionsQuery(signal<Uuid | undefined>(ID));
        });

        await askedFor(ID);
    });
});
