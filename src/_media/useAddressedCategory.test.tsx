import { createSignal, flush } from "solid-js";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Uuid } from "../_models/Uuid";
import { MediaParams } from "./services/_navigation";
import { useAddressedCategory } from "./useAddressedCategory";
import { managed } from "../_testing/sharing";
import { ApiProvider, answering, failure } from "../_testing/api";

const dto = (id: string) => ({
    id,
    year: 2019,
    slug: "a-trip",
    effectiveDate: "2019-06-01",
    modified: "2019-06-01"
});

// 2019's list holds the category the address names; a category answers as itself
const answerCategories = (path: string) => {
    if (path === "categories/years/2019") {
        return [dto("from-address")];
    }

    const id = /^categories\/([^/?]+)$/.exec(path)?.[1];

    return id ? dto(id) : failure(404);
};

const params = () => ({ categoryYear: "2019", categorySlug: "a-trip", mediaSlug: "a-photo" });

// the hook, mounted where a page would mount it - beneath the API it asks
const mountWithCategories = <T,>(use: () => T) => {
    const asked = answering(answerCategories);
    let result!: T;

    const Probe = () => {
        result = use();

        return null;
    };

    render(() => (
        <ApiProvider>
            <Probe />
        </ApiProvider>
    ));

    return { result, asked };
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("the open photo's category", () => {
    test("comes from the address before the photo has loaded", async () => {
        const { result, asked } = mountWithCategories(() => useAddressedCategory(params));

        await vi.waitFor(() => expect(result.categoryId()).toBe("from-address"));
        expect(asked).toContain("GET categories/years/2019");
    });

    // it is in no listing, but whoever looks after it can still open it
    test("is found when it has no photos, for whoever looks after it", async () => {
        const hike = managed({ mediaCount: 0 });
        const asked = answering(path => {
            if (path === "categories/years/2027") {
                return [];
            }

            if (path === "categories/managed") {
                return [hike];
            }

            return path === `categories/managed/${hike.id}` ? hike : failure(404);
        });
        let result!: ReturnType<typeof useAddressedCategory>;

        const Probe = () => {
            result = useAddressedCategory(() => ({ categoryYear: "2027", categorySlug: "hike" }));

            return null;
        };

        render(() => (
            <ApiProvider>
                <Probe />
            </ApiProvider>
        ));

        await vi.waitFor(() => expect(result.category.data?.name).toBe("Hike"));
        expect(result.category.data?.teaser).toBeUndefined();
        expect(asked).toContain(`GET categories/${hike.id}`);
    });

    // the random stack crosses years photo by photo; a year's list for each would be waste
    test("and from the photo once it has, without asking for the year's list", async () => {
        const { result, asked } = mountWithCategories(() =>
            useAddressedCategory(params, () => "from-photo" as Uuid)
        );

        expect(result.categoryId()).toBe("from-photo");
        await vi.waitFor(() => expect(asked).toContain("GET categories/from-photo"));
        expect(asked.some(request => request.includes("categories/years"))).toBe(false);
    });

    /*
       Picking a photo from the random grid: the address gains it while the
       photo's id is already there to be had - but the lookup first ran before
       the service that supplies it existed, so reading that id tracked nothing.
    */
    test("follows the address to a photo picked after the lookup first ran", async () => {
        const [address, setAddress] = createSignal<MediaParams>({});
        const created: { service?: { categoryId: () => Uuid } } = {};

        const { asked } = mountWithCategories(() =>
            useAddressedCategory(address, () => created.service?.categoryId())
        );
        flush();
        expect(asked).toEqual([]);

        created.service = { categoryId: () => "from-photo" as Uuid };
        setAddress(params());
        flush();

        await vi.waitFor(() => expect(asked).toContain("GET categories/from-photo"));
    });
});
