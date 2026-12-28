import { Component, For, Show } from "solid-js";

import { useCategoriesByYear } from "./hooks/useCategoriesByYear";

import Toolbar from "./components/Toolbar";
import ApprovalNotice from "./components/ApprovalNotice";
import CategoryFilterBar from "./components/CategoryFilterBar";
import NewCategoryButton from "./components/NewCategoryButton";
import NoCategoriesMatch from "./components/NoCategoriesMatch";
import YearList from "./components/YearList";
import Layout from "../_components/layout/Layout";
import PageHeader from "../_components/layout/PageHeader";
import SkeletonList from "../_components/loading/SkeletonList";
import QueryBoundary from "../_components/state/QueryBoundary";
import { favoriteSetter } from "../_models/utils/FavoriteUtils";

const ListView: Component = () => {
    const { categoriesToDisplay, noMatches, answers, setIsFavoriteMutation } =
        useCategoriesByYear();

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    return (
        // Layout wraps every state so the backdrop and toolbar are constant -
        // see the note in Grid.tsx
        <Layout toolbar={<Toolbar />} pageTitle="Categories">
            {/* outside the boundary: the name and the filters do not wait for the data */}
            <PageHeader
                title="Categories"
                titleAction={<NewCategoryButton />}
                pinned={false}
                actions={<CategoryFilterBar />}
            />
            <ApprovalNotice />

            <QueryBoundary
                errorTitle="Could not load categories"
                skeleton={<SkeletonList />}
                on={answers()}
            >
                <Show when={!noMatches()} fallback={<NoCategoriesMatch />}>
                    <For
                        each={Object.keys(categoriesToDisplay())
                            .map(x => parseInt(x, 10))
                            .sort()
                            .reverse()}
                    >
                        {(year, idx) => (
                            <YearList
                                year={year}
                                categories={categoriesToDisplay()[year] ?? []}
                                enableEagerLoading={idx() === 0}
                                setIsFavorite={setIsFavorite}
                            />
                        )}
                    </For>
                </Show>
            </QueryBoundary>
        </Layout>
    );
};

export default ListView;
