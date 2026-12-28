import { Component, Show } from "solid-js";

import { useRunsCategory } from "../../_contexts/api/sharing";
import { Uuid } from "../../_models/Uuid";
import { useOpenCategoryCards } from "../hooks/useOpenCategoryCards";

import EmptyState from "../../_components/state/EmptyState";

const ICON = "icon-[ic--round-add-photo-alternate]";

// where the photos will be. Whoever looks after it can already say who will see them
const EmptyCategory: Component<{ categoryId: Uuid }> = props => {
    const runsCategory = useRunsCategory(() => props.categoryId);
    const openCards = useOpenCategoryCards();

    return (
        <Show when={runsCategory()} fallback={<EmptyState icon={ICON} title="No photos yet" />}>
            <EmptyState
                icon={ICON}
                title="No photos yet"
                detail="Until there are some, only you and the site's admins have it in the listing."
                actionLabel="Name and share it"
                onAction={openCards}
            />
        </Show>
    );
};

export default EmptyCategory;
