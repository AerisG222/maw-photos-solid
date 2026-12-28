import { Component } from "solid-js";
import ListingSurface from "../../_components/listing/ListingSurface";

import { Category } from "../../_models/Category";
import { ListedCategory, isEmptyCategory } from "../_filters";
import { EAGER_THRESHOLD } from "../../_models/utils/Constants";

import CategoryCard from "../../_components/categories/CategoryCard";
import { useCategoryRowHeight } from "../../_components/categories/useCategoryRowHeight";
import EmptyCategoryCard from "../../_components/categories/EmptyCategoryCard";
import YearHeading from "./YearHeading";

interface Props {
    year: number;
    categories: ListedCategory[];
    enableEagerLoading: boolean;
    setIsFavorite: (category: Category, isFavorite: boolean) => void;
}

const YearGrid: Component<Props> = props => {
    const rowHeight = useCategoryRowHeight("categories", { hideYear: true });

    return (
        <section>
            <YearHeading year={props.year} />

            {/*
                The entrance is on the group, not each card. Favoriting refetches
                the list, which gives every category a new identity and makes the
                reference-keyed <For> re-create every card - a per-card animation
                would replay across the whole grid on each heart click. This
                container instance is keyed by year, so it survives the refetch
                and animates only when the year first appears.
            */}
            <ListingSurface
                animate
                class="mb-4"
                estimatedRowHeight={rowHeight()}
                items={props.categories}
            >
                {(category, index) =>
                    isEmptyCategory(category) ? (
                        <EmptyCategoryCard area="categories" category={category} />
                    ) : (
                        <CategoryCard
                            area="categories"
                            hideYear
                            category={category}
                            eager={props.enableEagerLoading && index <= EAGER_THRESHOLD}
                            setIsFavorite={props.setIsFavorite}
                        />
                    )
                }
            </ListingSurface>
        </section>
    );
};

export default YearGrid;
