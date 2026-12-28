import { Component, For } from "solid-js";

import { Category } from "../../_models/Category";
import { ListedCategory, isEmptyCategory } from "../_filters";
import { EAGER_THRESHOLD } from "../../_models/utils/Constants";

import CategoryListItem from "../../_components/categories/CategoryListItem";
import EmptyCategoryListItem from "../../_components/categories/EmptyCategoryListItem";
import YearHeading from "./YearHeading";

interface Props {
    year: number;
    categories: ListedCategory[];
    enableEagerLoading: boolean;
    setIsFavorite: (category: Category, isFavorite: boolean) => void;
}

const YearList: Component<Props> = props => {
    return (
        <section>
            <YearHeading year={props.year} />

            {/* entrance on the group, not each row - see the note in YearGrid */}
            <div class="mb-4 rise-in">
                <For each={props.categories}>
                    {(category, idx) =>
                        isEmptyCategory(category) ? (
                            <EmptyCategoryListItem category={category} />
                        ) : (
                            <CategoryListItem
                                category={category}
                                eager={props.enableEagerLoading && idx() <= EAGER_THRESHOLD}
                                setIsFavorite={props.setIsFavorite}
                            />
                        )
                    }
                </For>
            </div>
        </section>
    );
};

export default YearList;
