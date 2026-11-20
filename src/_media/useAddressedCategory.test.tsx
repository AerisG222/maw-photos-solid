import { Accessor, createMemo, createRenderEffect, createSignal, flush } from "solid-js";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";

import { Uuid } from "../_models/Uuid";
import { MediaParams } from "./services/_navigation";
import { useAddressedCategory } from "./useAddressedCategory";
import { CategoriesContext } from "../_contexts/api/CategoriesContext";

const asked = { year: [] as number[], category: [] as (string | undefined)[] };

const categoriesService = {
    categoriesForYearQuery: (year: Accessor<number>) => {
        // its own computation, as a query's answer is - and where it reads its key
        const data = createMemo(() => {
            const wanted = year();
            asked.year.push(wanted);

            return Number.isNaN(wanted)
                ? undefined
                : {
                      year: wanted,
                      categories: [{ id: "from-address", year: 2019, slug: "a-trip" }]
                  };
        });

        return {
            get data() {
                return data();
            }
        };
    },
    // keyed as a query is: asked again only when something it read changes
    categoryQuery: (id: Accessor<Uuid | undefined>) => {
        createRenderEffect(id, wanted => void asked.category.push(wanted));

        return {};
    }
} as never;

const params = () => ({ categoryYear: "2019", categorySlug: "a-trip", mediaSlug: "a-photo" });

// the hook, mounted where a page would mount it - beneath the categories it asks
const mountWithCategories = <T,>(use: () => T): T => {
    let result!: T;

    const Probe = () => {
        result = use();

        return null;
    };

    render(() => (
        <CategoriesContext value={categoriesService}>
            <Probe />
        </CategoriesContext>
    ));

    return result;
};

afterEach(cleanup);

describe("the open photo's category", () => {
    test("comes from the address before the photo has loaded", () => {
        asked.year.length = 0;

        const { categoryId } = mountWithCategories(() => useAddressedCategory(params));

        expect(categoryId()).toBe("from-address");
        expect(asked.year).toEqual([2019]);
    });

    // the random stack crosses years photo by photo; a year's list for each would be waste
    test("and from the photo once it has, without asking for the year's list", () => {
        asked.year.length = 0;

        const { categoryId } = mountWithCategories(() =>
            useAddressedCategory(params, () => "from-photo" as Uuid)
        );

        expect(categoryId()).toBe("from-photo");
        expect(asked.year.every(year => Number.isNaN(year))).toBe(true);
    });

    /*
       Picking a photo from the random grid: the address gains it while the
       photo's id is already there to be had - but the lookup first ran before
       the service that supplies it existed, so reading that id tracked nothing.
    */
    test("follows the address to a photo picked after the lookup first ran", () => {
        const [address, setAddress] = createSignal<MediaParams>({});
        const created: { service?: { categoryId: () => Uuid } } = {};
        asked.category.length = 0;

        mountWithCategories(() =>
            useAddressedCategory(address, () => created.service?.categoryId())
        );
        flush();
        expect(asked.category).toEqual([undefined]);

        created.service = { categoryId: () => "from-photo" as Uuid };
        setAddress(params());
        flush();

        expect(asked.category.at(-1)).toBe("from-photo");
    });
});
