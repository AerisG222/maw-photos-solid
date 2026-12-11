import { Component, Show, createSignal, createEffect, useContext } from "solid-js";
import ListingSurface from "../_components/listing/ListingSurface";
import { placeRowHeight } from "../_components/listing/_rows";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { getRouteApi } from "@tanstack/solid-router";

import { placeLink } from "./_routes";
import { PlacesSearch } from "./_search";
import { feedLink } from "../_media/feed/_routes";
import { useGoTo } from "../_media/services/_navigation";
import { PlaceFilter, usePlace, usePlaces } from "../_contexts/api/places";
import { suspending } from "../_contexts/api/_queryHooks";
import { AuthContext } from "../_contexts/AuthContext";
import { isLeafPlace, Place } from "../_models/Place";
import { isUuid, Uuid } from "../_models/Uuid";
import { EAGER_THRESHOLD } from "../_models/utils/Constants";

import QueryBoundary from "../_components/state/QueryBoundary";
import ErrorMessage from "../_components/error/ErrorMessage";
import EmptyState from "../_components/state/EmptyState";
import Layout from "../_components/layout/Layout";
import PlaceCard from "./components/PlaceCard";
import PageHeader from "../_components/layout/PageHeader";
import StickyHeader from "../_components/layout/StickyHeader";
import PlaceChain from "./components/PlaceChain";
import PlaceCoverDialog from "./components/PlaceCoverDialog";
import PlaceMergeDialog from "./components/PlaceMergeDialog";
import PlaceMoveDialog from "./components/PlaceMoveDialog";
import PlaceSearchBar from "./components/PlaceSearchBar";
import SkeletonGrid from "../_components/loading/SkeletonGrid";
import Toolbar from "./components/Toolbar";
import { usePlaceChain } from "./usePlaceChain";
import { placesRoute } from "./_routeTree";

/*
   Browsing by where a photograph was taken, and - for an administrator with edit
   mode on - correcting the tree while looking at it.

   A drill-down rather than a list: countries, then their states, then their
   cities, with the photographs of a whole subtree one click away at every level.
   A place with nothing inside it goes straight to its photographs instead, so no
   tile leads to a page that only says there is nothing further down.

   Every listing is scoped to what the caller can see, so a place holding nothing
   visible to them is absent rather than empty. That is the whole read access
   story: there is no permission to check here, because a place the caller may not
   browse never arrives. Editing is different - it is offered on `isAdmin`, and
   then refused again by the API and by the database, which is what actually
   enforces it.
*/
const route = getRouteApi("/places/{-$placeId}");

const Browse: Component = () => {
    const goTo = useGoTo();
    const params = route.useParams();
    const searchParams = route.useSearch();
    const navigate = route.useNavigate();
    const [authContext] = useContext(AuthContext);
    const [listing] = useContext(ListingSettingsContext);

    // a route parameter matches on shape alone, so a typed url can hand this page
    // a segment that was never an id - treated as the root rather than requested
    // and refused
    const placeId = (): Uuid | undefined => {
        const id = params().placeId;

        return isUuid(id) ? id : undefined;
    };
    // already trimmed - the route validated it, see _routes.ts
    const search = () => searchParams().q ?? "";

    // the query string, changed in place - the level of the tree stays where it is
    const changeSearch = (change: Partial<PlacesSearch>) =>
        void navigate({
            to: placesRoute.to,
            params: params(),
            search: { ...searchParams(), ...change }
        });

    const isAdmin = () => !!authContext.accountStatus?.isAdmin;

    /*
       Edit mode. Read from the url so it survives a reload and can be linked, and
       gated on the account rather than on the parameter alone - a non-admin who
       types it gets the plain browse rather than buttons that would be refused.
    */
    const editing = () => isAdmin() && searchParams().edit === true;

    const toggleEditing = () => changeSearch({ edit: editing() ? undefined : true });

    const filter = (): PlaceFilter => ({
        parentId: placeId(),
        search: search()
    });

    const places = usePlaces(filter);
    /*
       The same query, for the grid under the QueryBoundary below: read there,
       the first answer and each new level's are waited on, and a failure is the
       boundary's to show. Everything above the grid reads `places` instead and
       goes on as before, never waiting on it.
    */
    const listed = suspending(places);
    const place = usePlace(placeId);
    const chain = usePlaceChain(placeId);

    /*
       The dialogs are held by id rather than by value, and the place is looked up
       again on every read. Choosing a cover patches the cached place, and that is
       how the dialog sees the copy it just published - it never has to track the
       result of its own write.
    */
    const [coverForId, setCoverForId] = createSignal<Uuid>();
    const [mergeId, setMergeId] = createSignal<Uuid>();
    const [moveId, setMoveId] = createSignal<Uuid>();

    /*
       A place with nothing inside it *is* its photographs, so its own page has
       nothing left to say - the chain names it, and the listing below would be
       empty. The tiles already skip it for that reason; this applies the same
       rule to the page, which is how a leaf is reached by a link, a bookmark, or
       by turning edit mode back off while standing on one.

       Replaced rather than pushed, so Back returns to the level the place was
       reached from rather than bouncing through the redirect.

       Not while editing - administering a leaf is done on this page, and it is
       the only way to reach its cover, its move and its merge. Not while a search
       is on either: that answers about the whole tree, and a redirect would throw
       the answer away.
    */
    createEffect(
        () =>
            !editing() && !search() && place.data && isLeafPlace(place.data)
                ? place.data.id
                : undefined,
        leaf => {
            if (leaf) {
                goTo(feedLink({ kind: "place", id: leaf }), { replace: true });
            }
        }
    );

    const findPlace = (id: Uuid | undefined): Place | undefined => {
        if (!id) {
            return undefined;
        }

        return place.data?.id === id ? place.data : places.data?.find(p => p.id === id);
    };

    // every link that moves around the tree keeps the mode, so drilling in while
    // editing does not quietly drop back to the plain browse
    const treeLink = (id?: Uuid) => placeLink(id, editing());

    const setSearch = (term: string) => changeSearch({ q: term.trim() || undefined });

    /*
       A tile leads to whatever is actually inside it. At the bottom of the tree
       that is the photographs, so a city opens its feed rather than a page whose
       only content would be that there is nothing further down.

       `childCount` is what makes this possible, and it has to come from the API:
       a city having no children follows from its kind, but a state whose only
       cities sit in categories this caller cannot reach is just as much a leaf to
       them.

       Editing overrides it. A leaf still has a cover to choose and a duplicate to
       be merged into, and the panel holding those is on its own page - so while
       editing, every tile drills in.
    */
    const tileLink = (item: Place) =>
        !editing() && isLeafPlace(item)
            ? feedLink({ kind: "place", id: item.id })
            : treeLink(item.id);

    /*
       The listing is left out entirely at a leaf rather than shown empty. Its
       heading and its tiles are the way further down, and there is no further
       down - the photographs are offered above, by the summary.

       A search keeps it, because there an empty answer is about what was asked for
       rather than about the place, and saying so is the point.
    */
    const showsChildren = () => {
        if (search() || !placeId()) {
            return true;
        }

        // once the listing has landed it is the truth, error included - a failure
        // belongs on screen rather than hidden as if the place were a leaf
        if (places.isSuccess) {
            return places.data.length > 0;
        }

        // until then the place itself already knows, and it lands first: without
        // this a city would flash a heading and a grid of skeletons on the way to
        // showing nothing
        return !place.data || !isLeafPlace(place.data);
    };

    const emptyMessage = (): { title: string; detail?: string } => {
        if (search()) {
            return { title: "No places match that search" };
        }

        return {
            title: "No places here yet",
            detail: "None of the media you can see has a location we recognized yet."
        };
    };

    return (
        <Layout
            toolbar={
                <Toolbar
                    placeId={placeId()}
                    canEdit={isAdmin()}
                    editing={editing()}
                    toggleEditing={toggleEditing}
                    chooseCover={() => setCoverForId(placeId())}
                    move={() => setMoveId(placeId())}
                    merge={() => setMergeId(placeId())}
                />
            }
        >
            {/*
                Only at the root, where there is no chain to name the screen. Below
                it the strip says where you are, and a heading repeating "Places"
                above it would be a second answer to a question already answered.
            */}
            <Show when={!placeId()}>
                <PageHeader
                    title="Places"
                    actions={<PlaceSearchBar search={search()} onSearch={setSearch} />}
                />
            </Show>

            {/* the way back up the tree, wherever the listing has got to - and it can wrap */}
            <Show when={placeId()}>
                <StickyHeader fromMd>
                    <PlaceChain links={chain()} link={treeLink} />
                </StickyHeader>
            </Show>

            {/*
                A place id in the path that answers 404 - a stale link, or a place
                that has since been merged away. The listing below it answers 200
                with nothing, which on its own reads as an empty place rather than
                a missing one.
            */}
            <Show when={placeId() && place.isError}>
                <ErrorMessage
                    title="Could not load this place"
                    error={place.error}
                    onRetry={() => void place.refetch()}
                />
            </Show>

            {/* below the chain, which can run the width of the page on its own */}
            <Show when={placeId()}>
                <div class="my-2 flex justify-end">
                    <PlaceSearchBar search={search()} onSearch={setSearch} />
                </div>
            </Show>

            <Show when={showsChildren()}>
                {/*
                    Only when a search narrowed the listing. Otherwise the grid
                    under the chain is self-evidently what is inside the place the
                    chain ends on, and "Within This Place" was a label for a thing
                    that had just been said.
                */}
                <Show when={search()}>
                    <h2 class="text-lg font-bold">{`Places matching "${search()}"`}</h2>

                    <p class="text-sm text-muted mb-2">
                        Searching every level of the tree, not just this one.
                    </p>
                </Show>

                <QueryBoundary
                    errorTitle="Could not load places"
                    skeleton={<SkeletonGrid />}
                    // another level, or another search, is another answer: its skeleton, not the last one's tiles
                    on={[placeId(), search()]}
                >
                    <Show
                        when={listed.data.length > 0}
                        fallback={
                            <EmptyState
                                icon="icon-[ic--round-place]"
                                title={emptyMessage().title}
                                detail={emptyMessage().detail}
                            />
                        }
                    >
                        {/* a place card is wider than a tile - see ListingSurface */}
                        <ListingSurface
                            animate
                            class="mb-4"
                            itemWidth={240}
                            estimatedRowHeight={placeRowHeight(listing.labels.places)}
                            items={listed.data}
                        >
                            {(item, index) => (
                                <PlaceCard
                                    place={item}
                                    link={tileLink(item)}
                                    leadsToMedia={!editing() && isLeafPlace(item)}
                                    showAncestry={!!search()}
                                    eager={index <= EAGER_THRESHOLD}
                                    onChooseCover={
                                        editing() ? chosen => setCoverForId(chosen.id) : undefined
                                    }
                                />
                            )}
                        </ListingSurface>
                    </Show>
                </QueryBoundary>
            </Show>

            {/*
                Mounted only for the people who can open them. They are closed
                until one of the buttons above sets its id, and those only exist
                in edit mode.
            */}
            <Show when={isAdmin()}>
                <PlaceCoverDialog
                    place={findPlace(coverForId())}
                    onClose={() => setCoverForId(undefined)}
                />

                {/*
                    Merged into another place, the one on this page no longer
                    exists - it would answer 404 here. So the page goes to where
                    it went, replacing the address rather than pushing, so Back
                    does not lead to a place that is gone.
                */}
                <PlaceMergeDialog
                    place={findPlace(mergeId())}
                    onClose={() => setMergeId(undefined)}
                    onMerged={(survivor, removed) => {
                        if (removed.id === placeId()) {
                            goTo(treeLink(survivor.id), { replace: true });
                        }
                    }}
                />

                <PlaceMoveDialog place={findPlace(moveId())} onClose={() => setMoveId(undefined)} />
            </Show>
        </Layout>
    );
};

export default Browse;
