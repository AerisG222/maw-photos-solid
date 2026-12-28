import { Component, Show } from "solid-js";

import { useCategoryMedia } from "../../_contexts/api/categories";
import { suspending } from "../../_contexts/api/_queryHooks";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";

import CandidateGrid from "../../_media/CandidateGrid";
import Icon from "../../_components/icon/Icon";
import SkeletonGrid from "../../_components/loading/SkeletonGrid";
import EmptyState from "../../_components/state/EmptyState";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    category: Category;
    coverMediaId: Uuid | null | undefined;
    disabled: boolean;
    onChoose: (media: Media) => void;
    onBack: () => void;
}

/*
   One category's media, as candidates for a place's cover.

   The whole category is shown rather than only the part taken at the place: the
   API knows which of these are eligible and says so, and filtering here would
   need a coordinate per photograph that no listing carries. Choosing one taken
   elsewhere is refused with an explanation rather than silently accepted, which
   is the one case worth warning about up front.
*/
const PlaceCoverCategoryMedia: Component<Props> = props => {
    const categoryId = () => props.category.id;
    // read under the boundary below: the first answer waits there, a failure throws to it
    const media = suspending(useCategoryMedia(categoryId));

    return (
        <>
            <div class="flex items-center gap-2 mb-2">
                <button class="btn btn-xs" onClick={() => props.onBack()}>
                    <Icon classes="icon-[ic--round-arrow-back]" />
                    Categories
                </button>

                <span class="text-sm font-bold truncate">
                    {props.category.name} ({props.category.year})
                </span>
            </div>

            <QueryBoundary
                errorTitle="Could not load this category"
                skeleton={<SkeletonGrid count={12} />}
                on={categoryId()}
            >
                <Show
                    when={(media.data?.length ?? 0) > 0}
                    fallback={
                        <EmptyState
                            icon="icon-[ic--round-photo-library]"
                            title="This category is empty"
                        />
                    }
                >
                    <p class="text-xs text-muted mb-2">
                        A category can span several places. Anything here that was taken somewhere
                        else cannot be this place's cover, and choosing it says so.
                    </p>

                    <CandidateGrid
                        items={media.data}
                        chosenId={props.coverMediaId}
                        title={() => "Publish as the cover"}
                        disabled={props.disabled}
                        onChoose={props.onChoose}
                    />
                </Show>
            </QueryBoundary>
        </>
    );
};

export default PlaceCoverCategoryMedia;
