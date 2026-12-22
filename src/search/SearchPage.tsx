import { Accessor, Component, Show, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";

import { SearchContext } from "./contexts/SearchContext";
import { useCategoryFavorite, useCategorySearch } from "../_contexts/api/categories";
import { Category } from "../_models/Category";
import { favoriteSetter } from "../_models/utils/FavoriteUtils";

import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";
import SearchBar from "./components/SearchBar";
import SearchFilterMenu from "./components/SearchFilterMenu";
import { useSearchFilters } from "./useSearchFilters";
import QueryBoundary from "../_components/state/QueryBoundary";
import LoadMore from "../_components/listing/LoadMore";
import { suspending } from "../_contexts/api/_queryHooks";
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
    const [state] = useContext(SearchContext);
    const setIsFavoriteMutation = useCategoryFavorite();
    const { filters, activeCount, clear } = useSearchFilters();
    /*
       One subscription, re-keyed by the term. Rebuilding the query inside an
       effect created a new observer per search and disposed of none of them,
       and every leaked observer kept its query active for later invalidations.
    */
    const searchQuery = useCategorySearch(() => state.activeTerm, filters);
    /*
       The same query, read under the QueryBoundary below: the first page of each
       term is waited on there, and a failure with nothing to show is the
       boundary's. A page after the first that fails leaves the pages already
       here, with LoadMore offering to try again.
    */
    const listed = suspending(searchQuery);
    const results = () => listed.data.pages.flatMap(page => page?.results ?? []);

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    return (
        <Layout
            toolbar={<Toolbar>{props.toolbar}</Toolbar>}
            pageTitle={state.activeTerm ? `Search: ${state.activeTerm}` : "Search"}
        >
            <SearchBar filterMenu={<SearchFilterMenu />} />

            {/*
                The toolbar and search bar stay put so the term can be retried or
                edited. No term yet is no query - it never runs, and reading it
                would wait for good - so the results are not there to read.
            */}
            <Show when={state.activeTerm}>
                <QueryBoundary
                    errorTitle="Search could not be completed"
                    skeleton={props.skeleton}
                    // another term is another answer: its skeleton, not the last one's results
                    on={state.activeTerm}
                >
                    <Show
                        when={results().length > 0}
                        fallback={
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
                        {props.results(results, setIsFavorite)}

                        <LoadMore
                            hasMore={searchQuery.hasNextPage}
                            isLoading={searchQuery.isFetchingNextPage}
                            failed={searchQuery.isFetchNextPageError}
                            onLoad={() => void searchQuery.fetchNextPage()}
                        />
                    </Show>
                </QueryBoundary>
            </Show>
        </Layout>
    );
};

export default SearchPage;
