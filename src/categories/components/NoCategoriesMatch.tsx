import { Component, Show } from "solid-js";

import { useCategoryFilters } from "../hooks/useCategoryFilters";
import { useCategoryYear } from "../hooks/useCategoryYear";
import { useListingLink } from "../hooks/useListingLink";

import EmptyState from "../../_components/state/EmptyState";

const NoCategoriesMatch: Component = () => {
    const { filters, clear } = useCategoryFilters();
    const year = useCategoryYear();
    const listing = useListingLink();

    // these look for something to do, which may well be in another year
    const looksForWork = () => [filters().mine, filters().drafts, filters().pending].some(Boolean);

    return (
        <Show
            when={looksForWork() && year() !== "all"}
            fallback={
                <EmptyState
                    icon="icon-[ic--round-search-off]"
                    title="No categories match these filters"
                    actionLabel="Clear filters"
                    onAction={clear}
                />
            }
        >
            <EmptyState
                icon="icon-[ic--round-search-off]"
                title={`No categories in ${String(year())} match these filters`}
                actionLabel="Look in every year"
                actionLink={listing(filters())}
            />
        </Show>
    );
};

export default NoCategoriesMatch;
