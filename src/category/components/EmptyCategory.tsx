import { Component } from "solid-js";

import { useRunsCategory } from "../../_contexts/api/sharing";
import { Uuid } from "../../_models/Uuid";

import EmptyState from "../../_components/state/EmptyState";

/*
   Where the photos will be. Whoever looks after it can already say who will see them.

   The same whether or not some were uploaded, or the sidebar is open: it says nothing that stops
   being true, and coming and going with those only made it look broken.
*/
const EmptyCategory: Component<{ categoryId: Uuid }> = props => {
    const runsCategory = useRunsCategory(() => props.categoryId);

    return (
        <EmptyState
            icon="icon-[ic--round-add-photo-alternate]"
            title="No photos to show yet"
            detail={
                runsCategory()
                    ? "You can already name this category and choose who sees it, in the sidebar. Until it has photos, only you and the site's admins have it in the listing."
                    : undefined
            }
        />
    );
};

export default EmptyCategory;
