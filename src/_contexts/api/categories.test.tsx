import { cleanup, render, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering, testQueryClient } from "../../_testing/api";
import { useCategorySearch, useSetCategoryTeaser } from "./categories";
import { queryKeys } from "./_queryKeys";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("searching the categories", () => {
    test.each(["Mom & Dad", "C#", "1+1", "50%"])("asks for %s as it was typed", async term => {
        const asked = answering(() => ({ results: [], hasMoreResults: false, nextOffset: 0 }));

        const Probe = () => {
            useCategorySearch(
                () => term,
                () => ({ f: true, t: "photo" })
            );

            return null;
        };

        render(() => (
            <ApiProvider>
                <Probe />
            </ApiProvider>
        ));

        await waitFor(() => expect(asked).toHaveLength(1));

        const params = new URL(asked[0]!.replace("GET ", ""), "https://api.test").searchParams;

        expect(Object.fromEntries(params)).toEqual({ s: term, o: "0", f: "true", t: "photo" });
    });
});

describe("choosing a category's teaser", () => {
    test.each(["people", "clans", "places"] as const)(
        "leaves the %s feeds showing it to be asked for again",
        async area => {
            const asked = answering(() => null);
            const client = testQueryClient();
            const key = queryKeys[area].categories("s" as Uuid, { favoritesOnly: false });

            client.setQueryData(key, { pages: [], pageParams: [] });

            let choose: () => void = () => undefined;

            const Probe = () => {
                const mutation = useSetCategoryTeaser();

                choose = () =>
                    void mutation.mutate({
                        category: {
                            id: "c" as Uuid,
                            effectiveDate: new Date(2020, 0, 1)
                        } as Category,
                        media: { id: "m" as Uuid } as Media
                    });

                return null;
            };

            render(() => (
                <ApiProvider client={client}>
                    <Probe />
                </ApiProvider>
            ));

            choose();

            await waitFor(() => expect(asked).toHaveLength(1));
            await waitFor(() => expect(client.getQueryState(key)?.isInvalidated).toBe(true));
        }
    );
});
