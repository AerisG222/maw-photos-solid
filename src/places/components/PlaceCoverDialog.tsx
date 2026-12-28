import { Component, Match, Show, Switch, createMemo, createSignal } from "solid-js";

import { ApiError, describeError } from "../../_contexts/api/ApiError";
import { useClearPlaceCover, usePlaceMedia, useSetPlaceCover } from "../../_contexts/api/places";
import { suspending } from "../../_contexts/api/_queryHooks";
import { newMediaSeed } from "../../_models/utils/MediaUtils";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { Place } from "../../_models/Place";

import CandidateGrid from "../../_media/CandidateGrid";
import Dialog from "../../_components/overlay/Dialog";
import Icon from "../../_components/icon/Icon";
import PlaceCoverCategories from "./PlaceCoverCategories";
import PlaceCoverCategoryMedia from "./PlaceCoverCategoryMedia";
import SkeletonGrid from "../../_components/loading/SkeletonGrid";
import EmptyState from "../../_components/state/EmptyState";
import LoadMore from "../../_components/listing/LoadMore";
import { ScrollContainerProvider } from "../../_components/layout/ScrollContainerContext";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    // the place being given a cover, or undefined when the dialog is closed.
    // read live from the cache by the caller, so the choice made here is
    // reflected without this component tracking it separately
    place: Place | undefined;
    onClose: () => void;
}

/*
   How the candidates are being found: the place's whole feed, or the categories
   holding its media.

   Two ways in rather than one, because the feed alone does not scale down to a
   country - the United States holds 84,000 photographs, and no amount of paging
   is a way to find the one that represents it. Remembering the trip is.
*/
type Browsing = "media" | "categories";

/*
   Chooses the photograph that represents a place.

   Whichever way it is found, the candidate comes from a listing the API will
   accept - the place's own media, or a category holding some of it - so there is
   no eligibility rule here to keep in step with the server's.

   Choosing does not close the dialog. Publishing a cover is a judgment call
   made by looking at the result, and the header shows the published copy as soon
   as it exists, so a second try is one click rather than a re-open.
*/
const PlaceCoverDialog: Component<Props> = props => {
    const setCoverMutation = useSetPlaceCover();
    const clearCoverMutation = useClearPlaceCover();
    const [browsing, setBrowsing] = createSignal<Browsing>("media");
    const [category, setCategory] = createSignal<Category>();
    const [favoritesOnly, setFavoritesOnly] = createSignal(false);
    // undefined until asked for, so the picker opens on the newest media - which
    // is the right answer for a city, and no answer at all for a country
    const [seed, setSeed] = createSignal<number>();

    // the box this scrolls in, for the listing to tell when it is nearing the end
    const [scroller, setScroller] = createSignal<HTMLElement>();
    const placeId = () => props.place?.id;
    const mediaFilter = () => ({ favoritesOnly: favoritesOnly(), seed: seed() });
    /*
       Read under the boundary below: the first page waits there, and a failure
       with nothing to show is the boundary's. A later page that fails leaves
       the pages already here, with LoadMore offering to try again.
    */
    const media = suspending(usePlaceMedia(placeId, mediaFilter));

    // lazy, so it is first worked out where it is first read - under the boundary
    const candidates = createMemo(
        (): Media[] => media.data.pages.flatMap(page => page?.results ?? []),
        { lazy: true }
    );

    const pending = () => setCoverMutation.isPending || clearCoverMutation.isPending;

    const choose = (item: Media) => {
        const place = props.place;

        if (place && !pending()) {
            // one error line for both, so it is about the last thing tried
            clearCoverMutation.reset();
            void setCoverMutation.mutate({ placeId: place.id, mediaId: item.id });
        }
    };

    const clear = () => {
        const place = props.place;

        if (place && !pending()) {
            setCoverMutation.reset();
            void clearCoverMutation.mutate(place.id);
        }
    };

    // the mutation error belongs to the last attempt, not to the listing being
    // looked at, so moving between them clears it rather than leaving a refusal
    // hanging over an unrelated set of photographs
    const browse = (mode: Browsing) => {
        setCoverMutation.reset();
        clearCoverMutation.reset();
        setBrowsing(mode);
        setCategory(undefined);
    };

    const close = () => {
        setCoverMutation.reset();
        clearCoverMutation.reset();
        setBrowsing("media");
        setCategory(undefined);
        setFavoritesOnly(false);
        setSeed(undefined);
        props.onClose();
    };

    /*
       Mapped from the status rather than the response body, which the api layer
       does not carry. A 400 here is one of two refusals, both about the
       photograph that was picked, so it is worth saying what they are instead of
       "something went wrong".
    */
    const errorMessage = () => {
        const error = setCoverMutation.error ?? clearCoverMutation.error;

        if (!error) {
            return undefined;
        }

        if (error instanceof ApiError && error.status === 400) {
            return "That media could not be published - it is either not at this place, or has no rendition that may be published. Originals never are.";
        }

        return describeError(error);
    };

    return (
        <Dialog
            open={!!props.place}
            wide
            title={`Cover for ${props.place?.name ?? "this place"}`}
            cancelLabel="Done"
            onClose={close}
        >
            <div class="flex flex-wrap items-center gap-3 my-3">
                <Show
                    when={props.place?.coverUrl}
                    fallback={
                        <div class="flex items-center justify-center w-40 aspect-4/3 rounded-sm bg-base-300 text-base-content/40">
                            <Icon classes="icon-[ic--round-add-photo-alternate] text-3xl" />
                        </div>
                    }
                >
                    <img
                        src={props.place!.coverUrl!}
                        alt={`Cover of ${props.place!.name}`}
                        class="w-40 aspect-4/3 object-cover rounded-sm"
                    />
                </Show>

                <div class="flex flex-col gap-2">
                    <p class="text-sm">
                        The cover is published as a copy anyone signed in can see, whether or not
                        they can reach the photograph it came from. Choose one without people in it.
                    </p>

                    <div class="flex flex-wrap gap-2">
                        <button
                            class={["btn btn-sm", { "btn-active": favoritesOnly() }]}
                            aria-pressed={favoritesOnly() ? "true" : "false"}
                            onClick={() => setFavoritesOnly(!favoritesOnly())}
                        >
                            <Icon classes="icon-[ic--round-favorite]" />
                            Favorites Only
                        </button>

                        {/*
                                A fresh seed each time, so pressing it again
                                reshuffles rather than replaying the same order.
                                Only the media feed has an order to shuffle - a
                                shuffled list of categories would mean nothing.
                            */}
                        <Show when={browsing() === "media"}>
                            <button
                                class={["btn btn-sm", { "btn-active": seed() !== undefined }]}
                                onClick={() => setSeed(newMediaSeed())}
                            >
                                <Icon classes="icon-[ic--round-shuffle]" />
                                Shuffle
                            </button>
                        </Show>

                        <button
                            class="btn btn-sm btn-error btn-outline"
                            disabled={!props.place?.coverMediaId || pending()}
                            onClick={clear}
                        >
                            <Icon classes="icon-[ic--round-delete]" />
                            Remove Cover
                        </button>
                    </div>
                </div>
            </div>

            <div role="tablist" class="tabs tabs-border mb-2">
                <button
                    role="tab"
                    class={["tab", { "tab-active": browsing() === "media" }]}
                    aria-selected={browsing() === "media" ? "true" : "false"}
                    onClick={() => browse("media")}
                >
                    <Icon classes="icon-[ic--round-photo-library] mr-1" />
                    All Media
                </button>
                <button
                    role="tab"
                    class={["tab", { "tab-active": browsing() === "categories" }]}
                    aria-selected={browsing() === "categories" ? "true" : "false"}
                    onClick={() => browse("categories")}
                >
                    <Icon classes="icon-[ic--round-collections] mr-1" />
                    By Category
                </button>
            </div>

            <Show when={errorMessage()}>
                <p class="text-sm text-error mb-2" role="alert">
                    {errorMessage()}
                </p>
            </Show>

            <div ref={setScroller} class="max-h-[50vh] overflow-y-auto">
                <ScrollContainerProvider element={scroller}>
                    <Switch>
                        <Match when={browsing() === "categories" && category()}>
                            <PlaceCoverCategoryMedia
                                category={category()!}
                                coverMediaId={props.place?.coverMediaId}
                                disabled={pending()}
                                onChoose={choose}
                                onBack={() => setCategory(undefined)}
                            />
                        </Match>

                        <Match when={browsing() === "categories"}>
                            <PlaceCoverCategories
                                placeId={placeId()}
                                favoritesOnly={favoritesOnly()}
                                onSelect={setCategory}
                            />
                        </Match>

                        <Match when={browsing() === "media"}>
                            {/* no place is no query - it never runs, and reading it would wait for good */}
                            <Show when={placeId()}>
                                <QueryBoundary
                                    errorTitle="Could not load the media at this place"
                                    skeleton={<SkeletonGrid count={12} />}
                                    // another place, filter or shuffle is another answer
                                    on={`${placeId()}:${favoritesOnly()}:${seed()}`}
                                >
                                    <Show
                                        when={candidates().length > 0}
                                        fallback={
                                            <EmptyState
                                                icon="icon-[ic--round-photo-library]"
                                                title={
                                                    favoritesOnly()
                                                        ? "No favorites here yet"
                                                        : "There is nothing here to choose from"
                                                }
                                                detail={
                                                    favoritesOnly()
                                                        ? "None of the media here has been marked as a favorite."
                                                        : undefined
                                                }
                                            />
                                        }
                                    >
                                        <CandidateGrid
                                            items={candidates()}
                                            chosenId={props.place?.coverMediaId}
                                            title={() => "Publish as the cover"}
                                            disabled={pending()}
                                            onChoose={choose}
                                        />

                                        <LoadMore
                                            hasMore={media.hasNextPage}
                                            isLoading={media.isFetchingNextPage}
                                            failed={media.isFetchNextPageError}
                                            onLoad={() => void media.fetchNextPage()}
                                        />
                                    </Show>
                                </QueryBoundary>
                            </Show>
                        </Match>
                    </Switch>
                </ScrollContainerProvider>
            </div>
        </Dialog>
    );
};

export default PlaceCoverDialog;
