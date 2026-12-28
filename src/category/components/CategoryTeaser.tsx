import { Component, Show, createSignal } from "solid-js";

import CandidateGrid from "../../_media/CandidateGrid";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import {
    useCategory,
    useCategoryMedia,
    useSetCategoryTeaser
} from "../../_contexts/api/categories";
import { suspending } from "../../_contexts/api/_queryHooks";
import { Category } from "../../_models/Category";
import { getMediaTeaserUrl } from "../../_models/utils/MediaUtils";
import { Uuid } from "../../_models/Uuid";

import SkeletonGrid from "../../_components/loading/SkeletonGrid";
import Section from "../../_components/layout/Section";
import Dialog from "../../_components/overlay/Dialog";
import QueryBoundary from "../../_components/state/QueryBoundary";
import { explain } from "../../sharing/components/_explain";

// the photo that stands for a category in listings. One with no photos has none to choose
const CategoryTeaser: Component<{ categoryId: Uuid }> = props => {
    const category = suspending(useCategory(() => props.categoryId));
    const [isChoosing, setIsChoosing] = createSignal(false);

    return (
        <Show when={category.data?.teaser}>
            {teaser => (
                <Section title="Teaser">
                    <div class="my-2 flex flex-wrap items-center gap-4">
                        <img
                            class="rounded-sm"
                            src={getMediaTeaserUrl(teaser())}
                            alt="The current teaser"
                        />
                        <div class="min-w-40 flex-1">
                            <p class="mb-2 text-sm text-muted">
                                Stands for this category wherever it is listed.
                            </p>
                            <button
                                type="button"
                                class="btn btn-sm btn-primary btn-outline"
                                onClick={() => setIsChoosing(true)}
                            >
                                Choose another
                            </button>
                        </div>
                    </div>

                    <Show when={isChoosing()}>
                        <TeaserDialog
                            category={category.data}
                            onClose={() => setIsChoosing(false)}
                        />
                    </Show>
                </Section>
            )}
        </Show>
    );
};

const TeaserDialog: Component<{ category: Category; onClose: () => void }> = props => {
    const media = suspending(useCategoryMedia(() => props.category.id));
    const setTeaser = useSetCategoryTeaser();

    return (
        <Dialog
            open
            wide
            title="Choose the Teaser"
            // one kept to fewer people is refused, as everybody who sees the category sees this
            error={setTeaser.error ? explain(setTeaser.error) : undefined}
            onClose={props.onClose}
        >
            <div class="my-3 max-h-[60vh] overflow-y-auto p-1">
                <QueryBoundary
                    errorTitle="Could not load its photos"
                    skeleton={<SkeletonGrid count={12} />}
                >
                    <CandidateGrid
                        items={media.data ?? []}
                        chosenId={props.category.teaser?.id}
                        disabled={setTeaser.isPending}
                        title={item => `Use ${item.slug}`}
                        onChoose={item =>
                            afterSuccess(
                                setTeaser.mutate({ category: props.category, media: item }),
                                props.onClose
                            )
                        }
                    />
                </QueryBoundary>
            </div>
        </Dialog>
    );
};

export default CategoryTeaser;
