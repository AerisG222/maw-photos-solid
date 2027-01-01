import { Component, Show, useContext } from "solid-js";

import { CategoryMarksContext } from "../../_contexts/CategoryMarksContext";
import { plural } from "../../_models/Sharing";
import { useCategoryFilters } from "../hooks/useCategoryFilters";
import { useListingLink } from "../hooks/useListingLink";

import RouteLink from "../../_router/RouteLink";

// photos wait whichever year or filter was last chosen, so the listing says so by itself
const ApprovalNotice: Component = () => {
    const marks = useContext(CategoryMarksContext);
    const { filters } = useCategoryFilters();
    const listing = useListingLink();

    return (
        <Show when={marks.toApprove() > 0 && !filters().pending}>
            <p class="mb-4 px-4 text-center text-sm">
                {plural(marks.toApprove(), "media item")} waiting for you to approve.{" "}
                <RouteLink class="link" link={listing({ pending: true })}>
                    Show where
                </RouteLink>
            </p>
        </Show>
    );
};

export default ApprovalNotice;
