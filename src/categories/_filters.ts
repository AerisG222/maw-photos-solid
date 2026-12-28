import { Category } from "../_models/Category";
import { MediaType } from "../_models/MediaType";
import { ManagedCategory } from "../_models/Sharing";
import { Uuid } from "../_models/Uuid";
import { CategoryFilters } from "./_search";

// one with no photos has no teaser, type or heart, and is only listed for who looks after it
export type ListedCategory = Category | ManagedCategory;

export const isEmptyCategory = (category: ListedCategory): category is ManagedCategory =>
    "isDraft" in category;

export const countCategoryFilters = (filters: CategoryFilters) =>
    [
        filters.f,
        filters.t,
        filters.noGps,
        filters.restricted,
        filters.mine,
        filters.drafts,
        filters.pending
    ].filter(Boolean).length;

// the categories each filter that needs data of its own keeps; one left out keeps none
export type CategoriesByFilter = Partial<
    Record<"noGps" | "restricted" | "mine" | "drafts" | "pending", ReadonlySet<Uuid> | undefined>
>;

/*
   Each filter narrows what the one before it left, so together they mean all of
   them at once. Favorites is the category's own flag rather than whether it holds
   a favorite photo, and the type is whether it holds any of that type.
*/
export const filterCategories = <T extends ListedCategory>(
    categories: readonly T[],
    filters: CategoryFilters,
    keeps: CategoriesByFilter
) =>
    categories.filter(
        category =>
            (!filters.f || (!isEmptyCategory(category) && category.isFavorite)) &&
            (!filters.t ||
                (!isEmptyCategory(category) &&
                    category.mediaTypes.includes(filters.t as MediaType))) &&
            (["noGps", "restricted", "mine", "drafts", "pending"] as const).every(
                filter => !filters[filter] || !!keeps[filter]?.has(category.id)
            )
    );
