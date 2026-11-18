import { Accessor, Component } from "solid-js";
import type { JSX } from "@solidjs/web";

import { useSearchContext } from "./contexts/SearchContext";
import { Category } from "../_models/Category";
import { favoriteSetter } from "../_models/utils/FavoriteUtils";

import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";
import SearchBar from "./components/SearchBar";
import SearchFilterMenu from "./components/SearchFilterMenu";
import { useSearchFilters } from "./useSearchFilters";
import AsyncBoundary from "../_components/state/AsyncBoundary";
import LoadMore from "../_components/listing/LoadMore";
import { hasPages } from "../_components/error/_queryError";
import EmptyState from "../_components/state/EmptyState";

export type SetIsFavorite = (category: Category, isFavorite: boolean) => void;

interface Props {
    // extra controls for this view's toolbar, after the shared ones
    toolbar?: JSX.Element;
    skeleton: JSX.Element;
    /*
       Called once, with an accessor rather than the array: handing over the
       array would rebuild the whole listing - virtualiser and all - each time
       another page of results arrived, where the listing only needs its items.
    */
    results: (categories: Accessor<Category[]>, setIsFavorite: SetIsFavorite) => JSX.Element;
}

/*
   Everything the grid and the list have in common, which is everything but the
   results.

   They were two copies of one page that differed only in how a category is
   drawn - and two copies are how the recent searches came to look different
   between them. The search bar, the toolbar, the loading and error states and
   the query now exist once, and a view only says how to lay out what came back.
*/
const SearchPage: Component<Props> = props => {
    const [state, { categorySearchQuery, allSearchResults, setIsFavoriteMutation }] =
        useSearchContext();
    const { filters, activeCount, clear } = useSearchFilters();
    /*
       One subscription, re-keyed by the term. Rebuilding the query inside an
       effect created a new observer per search and disposed of none of them,
       and every leaked observer kept its query active for later invalidations.
    */
    const searchQuery = categorySearchQuery(() => state.activeTerm, filters);

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    return (
        <Layout toolbar={<Toolbar>{props.toolbar}</Toolbar>}>
            <SearchBar filterMenu={<SearchFilterMenu />} />

            {/*
                the toolbar and search bar stay put so the term can be retried or
                edited. The ready check also covers "no term yet": that query
                never runs, so it sits pending-but-idle forever and would
                otherwise skeleton an empty page.
            */}
            <AsyncBoundary
                queries={[searchQuery]}
                errorTitle="Search could not be completed"
                when={!state.activeTerm || hasPages(searchQuery)}
                skeleton={props.skeleton}
                isEmpty={!!state.activeTerm && allSearchResults(searchQuery).length === 0}
                empty={
                    <EmptyState
                        icon="icon-[ic--round-search-off]"
                        title={
                            activeCount() > 0
                                ? "No categories match these filters"
                                : "No categories match that search"
                        }
                        actionLabel={activeCount() > 0 ? "Clear filters" : undefined}
                        onAction={clear}
                    />
                }
            >
                {props.results(() => allSearchResults(searchQuery), setIsFavorite)}

                <LoadMore
                    hasMore={searchQuery.hasNextPage}
                    isLoading={searchQuery.isFetchingNextPage}
                    failed={searchQuery.isFetchNextPageError}
                    onLoad={() => void searchQuery.fetchNextPage()}
                />
            </AsyncBoundary>
        </Layout>
    );
};

export default SearchPage;
