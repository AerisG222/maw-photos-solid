import { Component, Show, createSignal } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import PhotoPicker from "../../_media/PhotoPicker";
import { useCategorySubmissions, useUnfiledMedia } from "../../_contexts/api/sharing";
import { plural } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import AddPhotosDialog from "./AddPhotosDialog";
import WaitingPhotos from "./WaitingPhotos";
import { sharingPhotosRoute } from "../../sharing/_routeTree";

import RouteLink from "../../_router/RouteLink";

/*
   What only some see above a category's photos: a way to add to it, for who may, then what is
   waiting, apart from the photos themselves, as nobody else sees those yet. Looking after the
   category itself is done in the sidebar. Draws nothing for everybody else, and holds nothing up.
*/
const CategoryContributions: Component<{ categoryId: Uuid }> = props => {
    const submissions = useCategorySubmissions(() => props.categoryId);
    const canAdd = () => !!submissions.data?.canAdd;
    const unfiled = useUnfiledMedia(canAdd);
    const [isAdding, setIsAdding] = createSignal(false);

    const canDecide = () => !!submissions.data?.canDecide;
    const waiting = () => submissions.data?.submissions.filter(s => !s.declinedAt) ?? [];
    // no longer for whoever decided, but for whoever added them
    const declined = () =>
        submissions.data?.submissions.filter(s => s.declinedAt && s.isYours) ?? [];
    // one declined here can go anywhere else, but here only if the reader decides
    const addable = () => {
        if (!canAdd()) {
            return [];
        }

        const refused = new Set(
            submissions.data?.needsApproval ? declined().map(s => s.media.id) : []
        );

        return unfiled.data?.filter(m => !refused.has(m.id)) ?? [];
    };

    return (
        <Show when={addable().length > 0 || waiting().length > 0 || declined().length > 0}>
            <div class="mb-4 flex flex-col gap-2 px-4">
                <Show when={addable().length > 0}>
                    <div>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline"
                            onClick={() => setIsAdding(true)}
                        >
                            Add media
                        </button>
                    </div>
                </Show>

                <Show when={waiting().length > 0}>
                    <section
                        aria-label="Waiting for approval"
                        class="rounded-sm border-1 border-dashed border-warning p-2"
                    >
                        <Show
                            when={canDecide()}
                            fallback={
                                <>
                                    <p class="mb-2 text-sm">
                                        {plural(waiting().length, "media item")} waiting for
                                        approval. Only you see these, until the owner approves them.{" "}
                                        <RouteLink
                                            class="link"
                                            link={linkOptions({ to: sharingPhotosRoute.to })}
                                        >
                                            Withdraw
                                        </RouteLink>
                                    </p>
                                    <PhotoPicker
                                        label="Media waiting for approval"
                                        photos={waiting().map(s => s.media)}
                                    />
                                </>
                            }
                        >
                            <WaitingPhotos submissions={waiting()} />
                        </Show>
                    </section>
                </Show>

                <Show when={declined().length > 0}>
                    <p class="text-sm text-muted">
                        {plural(declined().length, "media item")} you added{" "}
                        {declined().length === 1 ? "was" : "were"} declined.{" "}
                        <RouteLink class="link" link={linkOptions({ to: sharingPhotosRoute.to })}>
                            See why
                        </RouteLink>
                    </p>
                </Show>
            </div>

            <Show when={isAdding()}>
                <AddPhotosDialog
                    categoryId={props.categoryId}
                    photos={addable()}
                    needsApproval={!!submissions.data?.needsApproval}
                    onClose={() => setIsAdding(false)}
                />
            </Show>
        </Show>
    );
};

export default CategoryContributions;
