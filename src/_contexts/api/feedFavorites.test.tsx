import { cleanup, render, waitFor } from "@solidjs/testing-library";
import { InfiniteData, QueryKey } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { SearchResults } from "../../_models/SearchResults";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering, testQueryClient } from "../../_testing/api";
import { clanCategoriesQueryOptions, clanMediaQueryOptions } from "./_clansQueries";
import { personCategoriesQueryOptions, personMediaQueryOptions } from "./_peopleQueries";
import { placeCategoriesQueryOptions, placeMediaQueryOptions } from "./_placesQueries";
import { useCategoryFavorite } from "./categories";
import { useMediaFavorite } from "./media";

/*
   A saved favorite reaches every feed that shows the item.

   The heart is drawn from an overlay until the server answers and from the
   caches after, so a feed the save does not write to shows the heart fill and
   then empty again, though the server has it. Place media and every feed's
   categories were missed that way. The keys come from the feeds' own query
   options, so one that changes shape is caught here too.
*/

const SUBJECT = "3f2504e0-4f89-41d3-9a0c-0305e82c3301" as Uuid;
const ITEM = "3f2504e0-4f89-41d3-9a0c-0305e82c3302" as Uuid;
const OTHER = "3f2504e0-4f89-41d3-9a0c-0305e82c3303" as Uuid;

const getToken = () => Promise.resolve("token");
const filter = { favoritesOnly: false, seed: undefined };

type Feed = InfiniteData<SearchResults<{ id: Uuid; isFavorite: boolean }>>;

const feed = (): Feed => ({
    pages: [
        {
            results: [
                { id: ITEM, isFavorite: false },
                { id: OTHER, isFavorite: false }
            ],
            hasMoreResults: false,
            nextOffset: 0
        }
    ],
    pageParams: [0]
});

// the feed under this key, after `save` has favorited the item in it
const afterSaving = async (queryKey: QueryKey, useSave: () => () => void) => {
    const asked = answering(() => null);
    const client = testQueryClient();

    client.setQueryData(queryKey, feed());

    let save: () => void = () => undefined;

    const Probe = () => {
        save = useSave();

        return null;
    };

    render(() => (
        <ApiProvider client={client}>
            <Probe />
        </ApiProvider>
    ));

    save();

    await waitFor(() => expect(asked.some(path => path.endsWith("/favorite"))).toBe(true));
    // the answer, and the write that follows it
    await new Promise(resolve => setTimeout(resolve, 10));

    return client.getQueryData<Feed>(queryKey)?.pages[0]?.results.map(item => item.isFavorite);
};

const useSaveMedia = () => {
    const mutation = useMediaFavorite();

    return () => void mutation.mutate({ item: { id: ITEM } as Media, isFavorite: true });
};

const useSaveCategory = () => {
    const mutation = useCategoryFavorite();

    return () => void mutation.mutate({ item: { id: ITEM } as Category, isFavorite: true });
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("a saved favorite", () => {
    test.each<[string, QueryKey]>([
        ["person", personMediaQueryOptions(getToken, SUBJECT, filter).queryKey],
        ["clan", clanMediaQueryOptions(getToken, SUBJECT, filter).queryKey],
        ["place", placeMediaQueryOptions(getToken, SUBJECT, filter).queryKey]
    ])("of a photo reaches a %s's media", async (_subject, queryKey) => {
        expect(await afterSaving(queryKey, useSaveMedia)).toEqual([true, false]);
    });

    test.each<[string, QueryKey]>([
        ["person", personCategoriesQueryOptions(getToken, SUBJECT, false).queryKey],
        ["clan", clanCategoriesQueryOptions(getToken, SUBJECT, false).queryKey],
        ["place", placeCategoriesQueryOptions(getToken, SUBJECT, false).queryKey]
    ])("of a category reaches a %s's categories", async (_subject, queryKey) => {
        expect(await afterSaving(queryKey, useSaveCategory)).toEqual([true, false]);
    });
});
