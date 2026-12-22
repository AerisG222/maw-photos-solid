import { Component, createMemo, createSignal, latest, Show, useContext } from "solid-js";
import { getRouteApi } from "@tanstack/solid-router";
import ListingSurface from "../_components/listing/ListingSurface";
import { personRowHeight } from "../_components/listing/_rows";

import { afterSuccess } from "../_contexts/api/afterSuccess";
import {
    useClans,
    useCreateClan,
    useDeleteClan,
    useRenameClan,
    useSetClanPersons
} from "../_contexts/api/clans";
import { usePeople, usePersonFavorite } from "../_contexts/api/people";
import { suspending } from "../_contexts/api/_queryHooks";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { Clan } from "../_models/Clan";
import { Person } from "../_models/Person";
import { PersonSortName } from "../_models/PersonSort";
import { Uuid } from "../_models/Uuid";
import { EAGER_THRESHOLD } from "../_models/utils/Constants";

import ClanNameDialog from "./components/ClanNameDialog";
import ConfirmDialog from "../_components/overlay/ConfirmDialog";
import ClanSection from "./components/ClanSection";
import QueryBoundary from "../_components/state/QueryBoundary";
import Layout from "../_components/layout/Layout";
import PageHeader from "../_components/layout/PageHeader";
import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import FilterMenu from "../_components/filters/FilterMenu";
import Checkbox from "../_components/input/Checkbox";
import { useGoTo } from "../_media/services/_navigation";
import PersonCard from "./components/PersonCard";
import PersonFilterBar from "./components/PersonFilterBar";
import SelectionBar from "./components/SelectionBar";
import EmptyState from "../_components/state/EmptyState";
import SkeletonGrid from "../_components/loading/SkeletonGrid";
import Toolbar from "./components/Toolbar";
import { favoriteSetter } from "../_models/utils/FavoriteUtils";
import { ThumbnailSizeDefault, getThumbnailSize } from "../_models/ThumbnailSize";

// a face crop is square, as wide as a thumbnail - see personRowHeight
const THUMBNAIL_WIDTH = getThumbnailSize(ThumbnailSizeDefault).width;

/*
   What the face grid is currently being used for. Picking people is a mode
   rather than a separate screen, so the filter and sort that make someone
   findable are the same ones used to assemble a clan.
*/
type Picking =
    | { kind: "off" }
    | { kind: "create" }
    // the clan being edited, held so the bar can name it and the save knows
    // where to go
    | { kind: "members"; clan: Clan };

const route = getRouteApi("/people");

const GridView: Component = () => {
    const [listing] = useContext(ListingSettingsContext);
    const setIsFavoriteMutation = usePersonFavorite();
    const createClanMutation = useCreateClan();
    const renameClanMutation = useRenameClan();
    const setClanPersonsMutation = useSetClanPersons();
    const deleteClanMutation = useDeleteClan();

    const search = route.useSearch();
    const goTo = useGoTo();
    const [, { updateArea }] = useContext(AreaSettingsContext);
    const [filter, setFilter] = createSignal("");
    const [picking, setPicking] = createSignal<Picking>({ kind: "off" });
    const [selected, setSelected] = createSignal<Set<Uuid>>(new Set());
    const [naming, setNaming] = createSignal<"off" | "create" | "rename">("off");
    const [renaming, setRenaming] = createSignal<Clan | undefined>();
    const [deleting, setDeleting] = createSignal<Clan | undefined>();

    // under the QueryBoundary below: read before it lands, the list waits for it
    const people = suspending(usePeople());
    const clans = useClans();

    /*
       Favorites lead either ordering, mirroring the list the API hands back.
       Marking someone is how a caller gets the handful of people they actually
       look for to the top, so it outranks whichever key they chose.
    */
    const byFavoriteFirst = (a: Person, b: Person) => Number(b.isFavorite) - Number(a.isFavorite);

    const byName = (a: Person, b: Person) => byFavoriteFirst(a, b) || a.name.localeCompare(b.name);

    // most photographed first, and alphabetical within a tie so the order does
    // not shuffle between renders
    const byMediaCount = (a: Person, b: Person) =>
        byFavoriteFirst(a, b) || b.mediaCount - a.mediaCount || a.name.localeCompare(b.name);

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    // compared, not just read: the router hands back whatever the address says - see useCategoryMediaFilters
    const favoritesOnly = () => search().f === true;
    const setFavoritesOnly = (on: boolean) => {
        updateArea({ peopleFavoritesOnly: on });
        goTo({ to: ".", search: on ? { f: true } : {} }, { replace: true });
    };

    const peopleToDisplay = createMemo(() => {
        /*
           The typed filter through `latest`, Solid's form for an input read
           beside async data: the refetch after a favorite holds the list, and
           read plainly the name filter waited with it until it landed.
        */
        const term = latest(filter).trim().toLocaleLowerCase();
        const candidates = people.data;
        const all = favoritesOnly() ? candidates.filter(p => p.isFavorite) : candidates;
        const matches = term
            ? all.filter(person => person.name.toLocaleLowerCase().includes(term))
            : all;

        return matches.toSorted(listing.peopleSort === PersonSortName ? byName : byMediaCount);
    });

    const isPicking = () => picking().kind !== "off";

    const toggleSelected = (person: Person) => {
        // replaced rather than mutated so the grid sees the change
        setSelected(prev => {
            const next = new Set(prev);

            if (!next.delete(person.id)) {
                next.add(person.id);
            }

            return next;
        });
    };

    const startCreate = () => {
        setSelected(new Set<Uuid>());
        setPicking({ kind: "create" });
    };

    const startEditMembers = (clan: Clan) => {
        // seeded with who is already in it, so the same interaction adds and
        // removes: what is selected when the bar is saved is the membership
        setSelected(new Set(clan.members.map(member => member.id)));
        setPicking({ kind: "members", clan });
    };

    const stopPicking = () => {
        setPicking({ kind: "off" });
        setSelected(new Set<Uuid>());
        setClanPersonsMutation.reset();
    };

    const selectedIds = () => [...selected()];

    const submitPicking = () => {
        const current = picking();

        if (current.kind === "create") {
            // the name is asked for last: it is easier to name a group once you
            // can see who is in it
            setNaming("create");

            return;
        }

        if (current.kind === "members") {
            afterSuccess(
                setClanPersonsMutation.mutate({ id: current.clan.id, personIds: selectedIds() }),
                stopPicking
            );
        }
    };

    const submitName = (name: string) => {
        if (naming() === "create") {
            afterSuccess(createClanMutation.mutate({ name, personIds: selectedIds() }), () => {
                setNaming("off");
                stopPicking();
            });

            return;
        }

        const clan = renaming();

        if (clan) {
            afterSuccess(renameClanMutation.mutate({ id: clan.id, name }), () => {
                setNaming("off");
                setRenaming(undefined);
            });
        }
    };

    const cancelName = () => {
        setNaming("off");
        setRenaming(undefined);
        createClanMutation.reset();
        renameClanMutation.reset();
    };

    const startRename = (clan: Clan) => {
        setRenaming(clan);
        setNaming("rename");
    };

    const confirmDelete = () => {
        const clan = deleting();

        if (clan) {
            afterSuccess(deleteClanMutation.mutate(clan.id), () => setDeleting(undefined));
        }
    };

    const cancelDelete = () => {
        setDeleting(undefined);
        deleteClanMutation.reset();
    };

    const pickingTitle = () => {
        const current = picking();

        return current.kind === "members" ? `Members of ${current.clan.name}` : "New clan";
    };

    return (
        /*
           Layout wraps every state, not just the loaded one - see the note in the
           categories grid: it owns the backdrop and toolbar, and both are driven
           by settings alone, so they are safe to show while the list is in flight.
        */
        <Layout toolbar={<Toolbar />} pageTitle="People">
            <PageHeader
                title="People"
                actions={
                    <>
                        <PersonFilterBar filter={filter()} setFilter={setFilter} />

                        <FilterMenu
                            activeCount={favoritesOnly() ? 1 : 0}
                            onClear={() => setFavoritesOnly(false)}
                            toggleFavorites={() => setFavoritesOnly(!favoritesOnly())}
                        >
                            <Checkbox
                                title="Favorites"
                                name="filter-favorites"
                                isSelected={favoritesOnly()}
                                onChange={setFavoritesOnly}
                            />
                        </FilterMenu>
                    </>
                }
            >
                {/*
                    With the filter, so the two stay together: finding somebody
                    by name matters most while picking people for a clan, which
                    is when the count and the way out have to stay too.
                */}
                <Show when={isPicking()}>
                    <SelectionBar
                        title={pickingTitle()}
                        selectedCount={selected().size}
                        submitLabel={picking().kind === "create" ? "Name Clan" : "Save People"}
                        canSubmit={picking().kind !== "create" || selected().size > 0}
                        pending={setClanPersonsMutation.isPending}
                        error={
                            setClanPersonsMutation.error
                                ? "The people in this clan could not be saved. Please try again."
                                : undefined
                        }
                        onSubmit={submitPicking}
                        onClear={() => setSelected(new Set<Uuid>())}
                        onCancel={stopPicking}
                    />
                </Show>
            </PageHeader>

            <QueryBoundary errorTitle="Could not load people" skeleton={<SkeletonGrid />}>
                <Show when={people.data.length > 0} fallback={<EmptyLibrary />}>
                    <Show when={!isPicking()}>
                        <ClanSection
                            clans={clans}
                            onCreate={startCreate}
                            onEditMembers={startEditMembers}
                            onRename={startRename}
                            onDelete={setDeleting}
                        />
                    </Show>

                    <Show
                        when={peopleToDisplay().length > 0}
                        fallback={
                            <NoMatches
                                favoritesOnly={favoritesOnly()}
                                clear={() => {
                                    // both, or a name that matches nobody still lists nobody
                                    setFilter("");
                                    setFavoritesOnly(false);
                                }}
                            />
                        }
                    >
                        <ListingSurface
                            animate
                            class="mb-4"
                            estimatedRowHeight={personRowHeight(
                                THUMBNAIL_WIDTH,
                                listing.labels.people
                            )}
                            items={peopleToDisplay()}
                        >
                            {(person, index) => (
                                <PersonCard
                                    person={person}
                                    eager={index <= EAGER_THRESHOLD}
                                    selectable={isPicking()}
                                    selected={selected().has(person.id)}
                                    setIsFavorite={setIsFavorite}
                                    toggleSelected={toggleSelected}
                                />
                            )}
                        </ListingSurface>
                    </Show>
                </Show>
            </QueryBoundary>

            <ClanNameDialog
                open={naming() !== "off"}
                title={naming() === "rename" ? "Rename Clan" : "Name Your Clan"}
                submitLabel={naming() === "rename" ? "Save" : "Create"}
                initialName={renaming()?.name ?? ""}
                memberCount={naming() === "create" ? selected().size : undefined}
                pending={createClanMutation.isPending || renameClanMutation.isPending}
                error={createClanMutation.error ?? renameClanMutation.error}
                onSubmit={submitName}
                onCancel={cancelName}
            />

            <ConfirmDialog
                open={!!deleting()}
                title="Delete Clan"
                confirmLabel="Delete"
                destructive
                pending={deleteClanMutation.isPending}
                error={
                    deleteClanMutation.error
                        ? "The clan could not be deleted. Please try again."
                        : undefined
                }
                onConfirm={confirmDelete}
                onCancel={cancelDelete}
            >
                Delete <span class="font-bold">{deleting()?.name}</span>? The people in it are left
                alone - only the grouping goes away.
            </ConfirmDialog>
        </Layout>
    );
};

const EmptyLibrary: Component = () => (
    <EmptyState
        icon="icon-[ic--round-people]"
        title="Nobody has been identified yet"
        detail="Once faces have been recognized in the photos and videos you can see, everyone found will show up here."
    />
);

const NoMatches: Component<{ favoritesOnly: boolean; clear: () => void }> = props => (
    <Show
        when={props.favoritesOnly}
        fallback={
            <EmptyState icon="icon-[ic--round-search-off]" title="No people match that name" />
        }
    >
        <EmptyState
            icon="icon-[ic--round-search-off]"
            title="No people match these filters"
            actionLabel="Clear filters"
            onAction={props.clear}
        />
    </Show>
);

export default GridView;
