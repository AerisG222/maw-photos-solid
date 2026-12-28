import { describe, expect, test } from "vitest";

import { Category } from "../_models/Category";
import { managed } from "../_testing/sharing";
import { CategoriesByFilter, countCategoryFilters, filterCategories } from "./_filters";

const category = (id: string, isFavorite: boolean, mediaTypes: string[]) =>
    ({ id, isFavorite, mediaTypes }) as unknown as Category;

const photos = category("photos", false, ["photo"]);
const favorite = category("favorite", true, ["photo"]);
const both = category("both", false, ["photo", "video"]);
const all = [photos, favorite, both];

const ids = (list: Category[]) => list.map(c => c.id);
const run = (
    filters: Parameters<typeof filterCategories>[1],
    keeps: Partial<Record<keyof CategoriesByFilter, string[]>> = {}
) =>
    ids(
        filterCategories(
            all,
            filters,
            Object.fromEntries(
                Object.entries(keeps).map(([filter, kept]) => [filter, new Set(kept)])
            ) as CategoriesByFilter
        )
    );

describe("narrowing the categories", () => {
    test("to favorites uses the category's own flag", () => {
        expect(run({ f: true })).toEqual(["favorite"]);
    });

    test("to a type keeps any category holding that type", () => {
        expect(run({ t: "video" })).toEqual(["both"]);
        expect(run({ t: "photo" })).toEqual(["photos", "favorite", "both"]);
    });

    test("to those missing a location or restricted", () => {
        expect(run({ noGps: true }, { noGps: ["both"] })).toEqual(["both"]);
        expect(run({ restricted: true }, { restricted: ["photos"] })).toEqual(["photos"]);
    });

    test("to those that are unfinished, or have photos waiting", () => {
        expect(run({ drafts: true }, { drafts: ["photos"], pending: ["both"] })).toEqual([
            "photos"
        ]);
        expect(run({ pending: true }, { drafts: ["photos"], pending: ["both"] })).toEqual(["both"]);
    });

    test("leaves out one with nothing in it when asked for what is in them", () => {
        const empty = managed({ mediaCount: 0 });
        const keeps = { mine: new Set([empty.id]) };

        expect(filterCategories([empty], {}, keeps)).toEqual([empty]);
        expect(filterCategories([empty], { mine: true }, keeps)).toEqual([empty]);
        expect(filterCategories([empty], { t: "photo" }, keeps)).toEqual([]);
        expect(filterCategories([empty], { f: true }, keeps)).toEqual([]);
    });

    test("to the reader's own", () => {
        expect(run({ mine: true }, { mine: ["both"] })).toEqual(["both"]);
        expect(run({ mine: true })).toEqual([]);
    });

    test("by several means all of them", () => {
        expect(run({ f: true, noGps: true }, { noGps: ["both"] })).toEqual([]);
    });
});

test("each filter on counts once", () => {
    expect(countCategoryFilters({})).toBe(0);
    expect(
        countCategoryFilters({
            f: true,
            t: "video",
            noGps: true,
            restricted: true,
            mine: true,
            drafts: true,
            pending: true
        })
    ).toBe(7);
});
