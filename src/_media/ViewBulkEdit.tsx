import {
    Component,
    For,
    Show,
    createEffect,
    createMemo,
    createProjection,
    createSignal,
    createStore,
    onFlush,
    useContext
} from "solid-js";
import { useGoTo } from "./services/_navigation";

import { Media } from "../_models/Media";
import { GpsCoordinate } from "../_models/GpsCoordinate";
import { ThumbnailSizeDefault, getThumbnailSize } from "../_models/ThumbnailSize";
import { MediaViewGrid } from "../_models/MediaView";
import { Uuid } from "../_models/Uuid";
import { getMediaTeaserUrl } from "../_models/utils/MediaUtils";
import { MediaWithGps } from "./models/MediaWithGps";
import { IMapsMediaService } from "./services/IMapsMediaService";
import { AuthContext } from "../_contexts/AuthContext";
import { canEditGps, canShareCategories } from "../_models/AccountStatus";
import { afterSuccess } from "../_contexts/api/afterSuccess";
import {
    useBulkClearGpsOverride,
    useBulkClearMediaGroups,
    useBulkGpsOverride,
    useBulkSetMediaGroups,
    useCategoryRestrictions,
    useRestrictableGroups
} from "../_contexts/api/media";
import { useCategoryGroups, useSetCategoryGroups } from "../_contexts/api/categories";
import { useRunsCategory, useTakeOutOfCategory } from "../_contexts/api/sharing";
import { suspending } from "../_contexts/api/_queryHooks";
import { describeError, describeRefusal } from "../_contexts/api/ApiError";
import {
    MediaRestrictionProblem,
    describeCategoryGroupsProblem,
    describeRestrictionProblem,
    getRestrictionProblems
} from "../_models/MediaRestrictionProblem";
import { RestrictedMedia } from "../_models/RestrictedMedia";
import { AdminGroup, excludesAdmin, findAdminGroupId, groupNames } from "./access/_restriction";

import Toolbar from "./Toolbar";
import { categoryPageTitle } from "../_components/categories/_pageTitle";
import Layout from "../_components/layout/Layout";
import StickyCategoryHeader from "../_components/categories/StickyCategoryHeader";
import BulkEditSidebar from "./bulk-edit/BulkEditSidebar";
import { BulkEditFilter } from "./bulk-edit/BulkEditFilterCard";
import ConfirmDialog from "../_components/overlay/ConfirmDialog";
import Icon from "../_components/icon/Icon";
import IconButton from "../_components/icon/IconButton";
import QueryBoundary from "../_components/state/QueryBoundary";
import SkeletonGrid from "../_components/loading/SkeletonGrid";
import BulkEditPreview from "./bulk-edit/BulkEditPreview";
import MoveDialog from "./bulk-edit/MoveDialog";
import GpsBadges from "./bulk-edit/GpsBadges";
import OverrideGroupHeader from "./bulk-edit/OverrideGroupHeader";
import { findMissingGps } from "./bulk-edit/_missingGps";
import { movedMeters } from "./bulk-edit/_movedGps";
import { groupByOverride } from "./bulk-edit/_overrideGroups";
import { usePanelShape } from "../_components/overlay/SidePanel";

/*
   A photo on offer for selection. Most come from the category's media; a photo
   restricted to groups this admin does not hold is not among those - it is
   hidden from them like anyone else - so it comes from the restrictions list
   instead, with no image to show, since /assets would refuse it.
*/
interface SelectableMedia {
    id: Uuid;
    imageUrl: string | undefined;
    slug: string;
    isHiddenFromYou: boolean;
    // what the preview opens - absent for a photo hidden from you
    media: Media | undefined;
}

interface Props {
    mediaService: IMapsMediaService;
    /*
       Read inside the content area's QueryBoundary: waits for what the service
       is reading, and throws its failure there - see awaitQueries. The toolbar
       and the side panels are outside it, so they are up from the first frame.
    */
    awaitLoaded: () => void;
    // what the content is an answer to; another one brings the skeleton back
    loadKey?: unknown;
}

const ViewBulkEdit: Component<Props> = props => {
    const [auth] = useContext(AuthContext);
    // a gps editor is refused everything about who sees what, so it is not asked for
    const canShare = () => canShareCategories(auth.accountStatus);
    const bulkGpsOverrideMutation = useBulkGpsOverride();
    const bulkClearGpsOverrideMutation = useBulkClearGpsOverride();
    const bulkSetMediaGroupsMutation = useBulkSetMediaGroups();
    const bulkClearMediaGroupsMutation = useBulkClearMediaGroups();
    const setCategoryGroupsMutation = useSetCategoryGroups();
    const activeCategoryId = () => props.mediaService.getActiveCategory()?.id;
    // its owner, who may do with it what others need a permission for
    const runsCategory = useRunsCategory(activeCategoryId);
    const canRestrict = () => canShare() || runsCategory();
    const accessGroups = useRestrictableGroups(activeCategoryId, canRestrict);
    // read plainly, as an answer to have rather than one to wait for
    const adminGroupId = () => findAdminGroupId(accessGroups.data);
    const sharedCategoryId = () => (canShare() ? activeCategoryId() : undefined);
    const restrictions = useCategoryRestrictions(() =>
        canRestrict() ? activeCategoryId() : undefined
    );
    const categoryGroups = useCategoryGroups(sharedCategoryId);
    const takeOutMutation = useTakeOutOfCategory();
    const { docked } = usePanelShape();
    const goTo = useGoTo();

    /*
       The one view that is not offered on a narrow screen.

       Everything here is "pick photographs, then type one set of coordinates
       for all of them", which means having the selection and the form in view
       at once. Where the panel cannot dock it comes over the grid instead, so
       entering a location means covering the very thing you chose it for.

       The toolbar stops offering it, and this catches the rest: a bookmarked
       URL, a link from elsewhere, or a window dragged narrower while it is
       open. Same shape as the permission check on the route itself - see
       category/_routeTree.tsx - leave, rather than render something that cannot
       do its job.
    */
    createEffect(docked, isDocked => {
        if (!isDocked) {
            goTo(props.mediaService.getEntryLinkByView(MediaViewGrid), { replace: true });
        }
    });
    /*
       Which photos are chosen, by id, apart from the photos themselves: a
       toggle changes one flag, and the tile showing it keeps its element. It
       used to rebuild the list with a fresh object for the photo toggled,
       which drew that tile again from nothing on every click.
    */
    const [selection, setSelection] = createStore<Record<string, true>>({});
    const isSelected = (id: Uuid) => selection[id] === true;
    const [filter, setFilter] = createSignal<BulkEditFilter>("all");
    const [isGrouped, setIsGrouped] = createSignal(false);
    const [isConfirmingTakeOut, setIsConfirmingTakeOut] = createSignal(false);
    const [isMoving, setIsMoving] = createSignal(false);
    const [isConfirmingClear, setIsConfirmingClear] = createSignal(false);
    // the groups waiting on an answer to "hide these from admins?"
    const [pendingLockoutGroups, setPendingLockoutGroups] = createSignal<Uuid[]>();
    const [isConfirmingUnrestrict, setIsConfirmingUnrestrict] = createSignal(false);
    // the category groups waiting on an answer to "take this category from them?"
    const [pendingCategoryGroups, setPendingCategoryGroups] = createSignal<Uuid[]>();
    // the photo open in the preview, by id so a refetch beneath it does not move it
    const [previewId, setPreviewId] = createSignal<Uuid>();

    const buildSelectableMedia = (media: Media): SelectableMedia => ({
        id: media.id,
        imageUrl: getMediaTeaserUrl(media)!,
        slug: media.slug,
        isHiddenFromYou: false,
        media
    });

    const buildHiddenMedia = (restricted: RestrictedMedia): SelectableMedia => ({
        id: restricted.mediaId,
        imageUrl: undefined,
        slug: restricted.mediaSlug,
        isHiddenFromYou: true,
        media: undefined
    });

    /*
       Every photo on offer: the category's, then those hidden from you. A
       projection keyed by id, so as the media or the restrictions arrive -
       they land separately - a photo already here keeps its object, and its
       tile, rather than every tile being drawn again.
    */
    const media = createProjection<SelectableMedia[]>(
        () => [
            ...props.mediaService.getMediaList().map(buildSelectableMedia),
            ...(restrictions.data ?? []).filter(r => !r.isVisibleToYou).map(buildHiddenMedia)
        ],
        [],
        { key: "id" }
    );

    // the restriction on each restricted photo here, for the badges and the filter
    const restrictionById = createMemo(
        () => new Map((restrictions.data ?? []).map(r => [r.mediaId, r] as const))
    );

    const hiddenCount = () => (restrictions.data ?? []).filter(r => !r.isVisibleToYou).length;

    /*
       The photos a refused gps edit was for, chosen again so it can be retried.
       Not if others have been chosen since: the two together would be a
       selection nobody made.
    */
    const chooseAgain = (ids: Uuid[]) => {
        if (selectedIds().length === 0) {
            selectIds(ids, true);
        }
    };

    const onSave = async (gps: GpsCoordinate) => {
        const mediaToUpdate = selectedIds();

        bulkClearGpsOverrideMutation.reset();

        /*
           Assume success - make sure photos that may be removed from view are
           not still tracked as participating in a future edit. On its own
           frame: written beside the save, it was held until the save and its
           refetches had landed, and the selection sat there for seconds.
        */
        onFlush(() => setAll(false));

        await bulkGpsOverrideMutation
            .mutate({ mediaIds: mediaToUpdate, gpsCoordinate: gps })
            .catch(() => chooseAgain(mediaToUpdate));
    };

    // in the order they are listed, and only those still here
    const selectedIds = createMemo(() => media.filter(m => isSelected(m.id)).map(m => m.id));

    // chosen, and so in scope for the next edit, but filtered off the screen
    const selectedNotShownCount = () => {
        const shown = new Set(mediaToShow().map(m => m.id));

        return media.filter(m => isSelected(m.id) && !shown.has(m.id)).length;
    };

    const onConfirmClearOverride = async () => {
        const mediaToClear = selectedIds();

        bulkGpsOverrideMutation.reset();

        // as with a save: the cleared photos may leave the "with an override" view
        onFlush(() => {
            setAll(false);
            setIsConfirmingClear(false);
        });

        await bulkClearGpsOverrideMutation
            .mutate({ mediaIds: mediaToClear })
            .catch(() => chooseAgain(mediaToClear));
    };

    const gpsMessage = () => {
        const error = bulkGpsOverrideMutation.error ?? bulkClearGpsOverrideMutation.error;

        return error ? `Those locations could not be changed. ${describeError(error)}` : undefined;
    };

    /*
       Unlike a gps save, the selection is kept until the server agrees: a
       restriction is all or nothing, and a refused one comes back naming each
       photo that stopped it. Those are marked in the grid, so the admin can
       deselect them - or go change the teaser - and try again with the rest
       still chosen.
    */
    const restrict = (groups: Uuid[]) => {
        setPendingLockoutGroups(undefined);
        bulkClearMediaGroupsMutation.reset();
        setCategoryGroupsMutation.reset();

        afterSuccess(bulkSetMediaGroupsMutation.mutate({ mediaIds: selectedIds(), groups }), () =>
            setAll(false)
        );
    };

    const onRestrict = (groups: Uuid[]) => {
        if (auth.accountStatus?.isAdmin && excludesAdmin(groups, adminGroupId())) {
            setPendingLockoutGroups(groups);
        } else {
            restrict(groups);
        }
    };

    const onConfirmUnrestrict = () => {
        setIsConfirmingUnrestrict(false);
        bulkSetMediaGroupsMutation.reset();
        setCategoryGroupsMutation.reset();

        afterSuccess(bulkClearMediaGroupsMutation.mutate({ mediaIds: selectedIds() }), () =>
            setAll(false)
        );
    };

    // kept chosen when it is refused: it is all of them or none
    const onConfirmTakeOut = () => {
        const id = activeCategoryId();

        setIsConfirmingTakeOut(false);

        if (id) {
            afterSuccess(takeOutMutation.mutate({ id, mediaIds: selectedIds() }), () =>
                setAll(false)
            );
        }
    };

    const restrictionProblems = () => getRestrictionProblems(bulkSetMediaGroupsMutation.error);
    const categoryGroupsProblems = () => getRestrictionProblems(setCategoryGroupsMutation.error);

    /*
       What to say on each photo that stopped the last change, for marking it in
       the grid. Both kinds of refusal can name photos: a selection that could
       not be restricted, and restricted photos that depend on a group being taken
       away from the category. Only the latest attempt's are ever present - each
       card clears the other's refusal when it acts.
    */
    const messagesByMedia = createMemo(() => {
        const byMedia = new Map<Uuid, string[]>();

        const add = (
            problems: MediaRestrictionProblem[],
            describe: typeof describeRestrictionProblem
        ) => {
            for (const problem of problems) {
                if (problem.mediaId) {
                    byMedia.set(problem.mediaId, [
                        ...(byMedia.get(problem.mediaId) ?? []),
                        describe(problem)
                    ]);
                }
            }
        };

        add(restrictionProblems(), describeRestrictionProblem);
        add(categoryGroupsProblems(), describeCategoryGroupsProblem);

        return byMedia;
    });

    const countPhotos = (problems: MediaRestrictionProblem[]) =>
        new Set(problems.filter(p => p.mediaId).map(p => p.mediaId)).size;

    /*
       A refusal in words: problems with the request itself said outright, and
       those that belong to a photo summarized here and spelled out on the photo.
    */
    const describeProblemsOrError = (
        error: Error | null,
        problems: MediaRestrictionProblem[],
        describe: typeof describeRestrictionProblem,
        photoSummary: (count: number) => string
    ) => {
        if (!error) {
            return [];
        }

        if (problems.length === 0) {
            return [describeError(error)];
        }

        const general = problems.filter(p => !p.mediaId).map(describe);
        const photoCount = countPhotos(problems);

        return photoCount === 0 ? general : [...general, photoSummary(photoCount)];
    };

    const photos = (count: number) => `${count} ${count === 1 ? "photo" : "photos"}`;
    const outlined = (count: number) =>
        `${count === 1 ? "it is" : "they are"} outlined in red, and pointing at one says why.`;

    const restrictionMessages = () =>
        describeProblemsOrError(
            bulkSetMediaGroupsMutation.error ?? bulkClearMediaGroupsMutation.error,
            restrictionProblems(),
            describeRestrictionProblem,
            count =>
                `Nothing was changed. ${photos(count)} could not be restricted - ${outlined(count)}`
        );

    const categoryGroupsMessages = () =>
        describeProblemsOrError(
            setCategoryGroupsMutation.error,
            categoryGroupsProblems(),
            describeCategoryGroupsProblem,
            count =>
                `Nothing was changed. ${photos(count)} restricted to a group you removed - ${outlined(count)} Change ${count === 1 ? "its" : "their"} restriction first.`
        );

    const describeProblems = (id: Uuid) => messagesByMedia().get(id)?.join(" ");

    const saveCategoryGroups = (groups: Uuid[]) => {
        const categoryId = activeCategoryId();

        setPendingCategoryGroups(undefined);
        bulkSetMediaGroupsMutation.reset();
        bulkClearMediaGroupsMutation.reset();

        if (categoryId) {
            void setCategoryGroupsMutation.mutate({ categoryId, groups });
        }
    };

    /*
       Taking a group away takes the whole category from everyone who saw it
       through that group, so that is asked about. Granting one is not.
    */
    const removedGroups = (groups: Uuid[]) =>
        (categoryGroups.data ?? []).filter(group => !groups.includes(group));

    const onSaveCategoryGroups = (groups: Uuid[]) => {
        if (removedGroups(groups).length > 0) {
            setPendingCategoryGroups(groups);
        } else {
            saveCategoryGroups(groups);
        }
    };

    // one flag for each photo listed
    const selectIds = (ids: Iterable<Uuid>, doSelect: boolean) =>
        setSelection(s => {
            for (const id of ids) {
                if (doSelect) {
                    s[id] = true;
                } else {
                    delete s[id];
                }
            }
        });

    const setAll = (doSelect: boolean) => {
        if (doSelect) {
            selectIds(
                media.map(m => m.id),
                true
            );
        } else {
            setSelection(() => ({}));
        }
    };

    // only what is on screen - with the gps filter on, the hidden photos already
    // have a location, and selecting them would overwrite it on the next save
    const selectAllShown = () => {
        const shown = new Set(mediaToShow().map(m => m.id));

        selectIds(shown, true);
    };

    const onFilterChange = (next: BulkEditFilter) => {
        setAll(false);
        setRangeAnchorId(undefined);
        setCurrentId(undefined);
        setFilter(next);
    };

    /*
       Where the reader is in the grid, for stepping between the photos with no
       location: the photo last stepped to, or last clicked. Marked rather than
       selected - the selection is what an edit applies to, and moving through
       the grid should not change it.
    */
    const [currentId, setCurrentId] = createSignal<Uuid>();

    /*
       The outline goes only on a photo a button stepped to - that is when it
       has to be found on screen. A clicked photo is under the pointer already,
       and outlining it too read as still selected after it was deselected.
    */
    const [isStepped, setIsStepped] = createSignal(false);

    const isMarked = (id: Uuid) => isStepped() && currentId() === id;

    let grid: HTMLDivElement | undefined;

    const locatedIds = createMemo(
        () => new Set(props.mediaService.mediaWithGps().map(x => x.media.id))
    );

    const missingGpsFrom = (step: -1 | 1) => {
        const shown = mediaToShow();
        const located = locatedIds();
        // one hidden from you has no picture to place, so it is never a gap to step to
        const skip = new Set(shown.filter(m => !m.media || located.has(m.id)).map(m => m.id));

        return findMissingGps(
            shown.map(m => m.id),
            id => skip.has(id),
            currentId(),
            step
        );
    };

    const stepToMissingGps = (step: -1 | 1) => {
        const id = missingGpsFrom(step);

        if (!id) {
            return;
        }

        setCurrentId(id);
        setIsStepped(true);

        // optional: jsdom has no scrollIntoView
        grid?.querySelector(`[data-media-id="${id}"]`)?.scrollIntoView?.({
            block: "nearest",
            behavior: "smooth"
        });
    };

    /*
       Where a shift-click range starts: the photo last clicked without shift.
       Everything on screen between it and the shift-clicked photo takes on the
       anchor's state, so a range can be selected or deselected. Without an
       anchor still on screen, a shift-click is a plain toggle.
    */
    const [rangeAnchorId, setRangeAnchorId] = createSignal<Uuid>();

    // returns whether the photo clicked is now selected - for its checkbox, see below
    const onItemClick = (id: Uuid, evt: MouseEvent): boolean => {
        setCurrentId(id);
        setIsStepped(false);

        const shown = mediaToShow();
        const anchorIndex = shown.findIndex(m => m.id === rangeAnchorId());
        const anchor = shown[anchorIndex];
        const index = shown.findIndex(m => m.id === id);

        if (!evt.shiftKey || !anchor || index === -1) {
            // worked out before the write: a read after it would still see the old value
            const next = !isSelected(id);

            setRangeAnchorId(id);
            selectIds([id], next);

            return next;
        }

        const doSelect = isSelected(anchor.id);
        const range = new Set(
            shown
                .slice(Math.min(anchorIndex, index), Math.max(anchorIndex, index) + 1)
                .map(m => m.id)
        );

        selectIds(range, doSelect);

        return doSelect;
    };

    const toggle = (id: Uuid) => selectIds([id], !isSelected(id));

    /*
       A photo hidden from you only appears under the restricted filter. It is
       there to have its restriction changed; the gps filters know nothing of
       it, and a select-all for a gps edit should not reach it.
    */
    const filteredMedia = createMemo(() => {
        const current = filter();

        if (current === "restricted") {
            const restricted = restrictionById();

            return media.filter(m => restricted.has(m.id));
        }

        const visible = media.filter(m => !m.isHiddenFromYou);

        if (current === "all") {
            return visible;
        }

        const withGps = props.mediaService.mediaWithGps();

        if (current === "withoutGps") {
            const ids = new Set(withGps.map(x => x.media.id));

            return visible.filter(m => !ids.has(m.id));
        }

        const matches =
            current === "movedByOverride"
                ? (x: MediaWithGps) => movedMeters(x.gps) !== undefined
                : (x: MediaWithGps) => !!x.gps.override;
        const ids = new Set(withGps.filter(matches).map(x => x.media.id));

        return visible.filter(m => ids.has(m.id));
    });

    // where each photo's location comes from, for the grouping and the pins that show and copy it
    const gpsDetailById = createMemo(
        () => new Map(props.mediaService.mediaWithGps().map(x => [x.media.id, x.gps] as const))
    );

    const groups = createMemo(() =>
        isGrouped() ? groupByOverride(filteredMedia(), id => gpsDetailById().get(id)) : []
    );

    /*
       In the order they are on screen, groups included: a shift-click range, the
       preview and the Missing GPS steps all go by it.
    */
    const mediaToShow = createMemo(() =>
        isGrouped() ? groups().flatMap(g => g.items) : filteredMedia()
    );

    // the group each photo is the first of, to put its header above
    const groupByFirstId = createMemo(() => new Map(groups().map(g => [g.items[0]!.id, g])));

    /*
       What the preview steps through: the photos on screen, in their order,
       less any hidden from you - there is no image of those to show.
    */
    const previewItems = () =>
        mediaToShow()
            .filter(m => !!m.media)
            .map(m => ({ media: m.media!, isSelected: isSelected(m.id) }));

    // closes itself if the photo leaves the grid - a filter change, or a refetch
    const previewIndex = () => {
        const id = previewId();
        const index = id ? previewItems().findIndex(item => item.media.id === id) : -1;

        return index === -1 ? undefined : index;
    };

    const describeRestriction = (id: Uuid) => {
        const restriction = restrictionById().get(id);

        if (!restriction) {
            return undefined;
        }

        const names = groupNames(restriction.groups, accessGroups.data).join(", ");

        return restriction.isVisibleToYou
            ? `Restricted to ${names}`
            : `Restricted to ${names} - hidden from you`;
    };

    return (
        // the route refuses anybody else before this exists, see category/_routeTree.tsx
        <Show when={docked()}>
            <Layout
                pageTitle={categoryPageTitle(props.mediaService.getActiveCategory())}
                toolbar={
                    <Toolbar
                        mediaService={props.mediaService}
                        activeCategory={props.mediaService.getActiveCategory()}
                        activeMedia={props.mediaService.getActiveMedia()}
                    />
                }
                sidebar={
                    <BulkEditSidebar
                        canEditGps={canEditGps(auth.accountStatus) || runsCategory()}
                        canRestrict={canRestrict()}
                        canShare={canShare()}
                        canTakeOut={runsCategory()}
                        onTakeOut={() => setIsConfirmingTakeOut(true)}
                        onMove={() => setIsMoving(true)}
                        isTakeOutPending={takeOutMutation.isPending}
                        takeOutMessage={
                            takeOutMutation.error
                                ? describeRefusal(takeOutMutation.error)
                                : undefined
                        }
                        onSave={onSave}
                        gpsMessage={gpsMessage()}
                        onSelectAll={selectAllShown}
                        onDeselectAll={() => {
                            setAll(false);
                            setCurrentId(undefined);
                        }}
                        onPreviousMissingGps={() => stepToMissingGps(-1)}
                        onNextMissingGps={() => stepToMissingGps(1)}
                        hasPreviousMissingGps={missingGpsFrom(-1) !== undefined}
                        hasNextMissingGps={missingGpsFrom(1) !== undefined}
                        onClearOverride={() => setIsConfirmingClear(true)}
                        selectedCount={selectedIds().length}
                        selectedNotShownCount={selectedNotShownCount()}
                        filter={filter()}
                        onFilterChange={onFilterChange}
                        isGrouped={isGrouped()}
                        onGroupedChange={setIsGrouped}
                        hiddenCount={hiddenCount()}
                        /*
                           Read where the access cards draw them, under their
                           own boundaries: there the first answer waits, and a
                           failure is shown in place of the picker.
                        */
                        groups={
                            canRestrict() && accessGroups.isEnabled
                                ? suspending(accessGroups).data
                                : undefined
                        }
                        adminGroupId={adminGroupId()}
                        onRestrict={onRestrict}
                        onClearRestriction={() => setIsConfirmingUnrestrict(true)}
                        isRestrictionPending={
                            bulkSetMediaGroupsMutation.isPending ||
                            bulkClearMediaGroupsMutation.isPending
                        }
                        restrictionMessages={[
                            ...(restrictions.isError
                                ? [
                                      `Could not tell which photos are restricted. ${describeError(restrictions.error)}`
                                  ]
                                : []),
                            ...restrictionMessages()
                        ]}
                        // no category is no query - it never runs, and reading it would wait for good
                        categoryGroups={
                            categoryGroups.isEnabled ? suspending(categoryGroups).data : undefined
                        }
                        onSaveCategoryGroups={onSaveCategoryGroups}
                        isCategoryGroupsPending={setCategoryGroupsMutation.isPending}
                        categoryGroupsMessages={categoryGroupsMessages()}
                    />
                }
            >
                <QueryBoundary
                    errorTitle="Could not load this category"
                    skeleton={<SkeletonGrid />}
                    on={props.loadKey}
                >
                    {props.awaitLoaded()}

                    <StickyCategoryHeader category={props.mediaService.getActiveCategory()} />

                    <div ref={grid} class="listing-flow mb-4">
                        <For each={mediaToShow()}>
                            {m => (
                                <>
                                    <Show when={groupByFirstId().get(m.id)}>
                                        {group => (
                                            <OverrideGroupHeader
                                                group={group()}
                                                onSelect={ids => selectIds(ids, true)}
                                            />
                                        )}
                                    </Show>
                                    <div
                                        data-media-id={m.id}
                                        aria-current={isMarked(m.id) ? "true" : undefined}
                                        // clear of the sticky header when a Missing GPS step scrolls up to it
                                        class={[
                                            "border-1 cursor-pointer text-center rounded-sm scroll-mt-10",
                                            {
                                                // where a Missing GPS button stepped to - dashed, unlike a selection; a problem's outline wins
                                                "outline-2 outline-dashed outline-offset-2 outline-info":
                                                    isMarked(m.id) && !messagesByMedia().has(m.id),
                                                /*
                                           Short of the selected border on hover. Full
                                           strength was the same color, so a photo just
                                           deselected - still under the pointer - looked
                                           as chosen as before until the pointer left.
                                        */
                                                "border-primary/40 hover:border-primary/70":
                                                    !isSelected(m.id) &&
                                                    !messagesByMedia().has(m.id),
                                                // chosen: what the next edit will change
                                                "border-primary ring-1 ring-primary":
                                                    isSelected(m.id) &&
                                                    !messagesByMedia().has(m.id),
                                                "bg-primary/15": isSelected(m.id),
                                                "border-error outline-2 outline-error":
                                                    messagesByMedia().has(m.id)
                                            }
                                        ]}
                                        title={describeProblems(m.id) ?? describeRestriction(m.id)}
                                        // keep a shift-click from also selecting text across the grid
                                        onMouseDown={evt => evt.shiftKey && evt.preventDefault()}
                                        onClick={evt => onItemClick(m.id, evt)}
                                    >
                                        <div class="flex items-center justify-center gap-1">
                                            <input
                                                type="checkbox"
                                                class="checkbox checkbox-sm my-1"
                                                aria-label={`Select ${m.slug}`}
                                                checked={isSelected(m.id)}
                                                /*
                                               The click decides the state, as a click on the photo
                                               around it does, and the box is then set to that - left
                                               to itself it would flip even when a shift-click range
                                               does not.

                                               Not by cancelling the click: a cancelled click on a
                                               checkbox is put back to how it was once the click is
                                               over - after Solid has already drawn the new state -
                                               and as nothing changes again, nothing draws it back. A
                                               box clicked to deselect its photo went on showing a
                                               tick for a photo no longer selected. Not cancelled,
                                               the box keeps what it is set to here.
                                            */
                                                onClick={evt => {
                                                    evt.stopPropagation();
                                                    evt.currentTarget.checked = onItemClick(
                                                        m.id,
                                                        evt
                                                    );
                                                }}
                                            />
                                            <GpsBadges gps={gpsDetailById().get(m.id)} />
                                            <Show when={describeRestriction(m.id)}>
                                                {description => (
                                                    <>
                                                        <Icon classes="icon-[ic--round-lock] text-warning" />
                                                        <span class="sr-only">{description()}</span>
                                                    </>
                                                )}
                                            </Show>
                                        </div>
                                        <Show
                                            when={m.imageUrl && m.media}
                                            fallback={
                                                <div
                                                    class="flex flex-col items-center justify-center gap-1 rounded-b-sm bg-base-200 text-base-content/60 text-xs px-1"
                                                    style={{
                                                        width: `${getThumbnailSize(ThumbnailSizeDefault).width}px`,
                                                        height: `${getThumbnailSize(ThumbnailSizeDefault).height}px`
                                                    }}
                                                >
                                                    <Icon classes="icon-[ic--round-visibility-off] text-2xl" />
                                                    <span class="truncate max-w-full">
                                                        {m.slug}
                                                    </span>
                                                    <span>Hidden from you</span>
                                                </div>
                                            }
                                        >
                                            {/* preview shows on hover, or when tabbed to */}
                                            <div class="relative group">
                                                <img
                                                    src={m.imageUrl}
                                                    /* the checkbox beside it carries the meaning */
                                                    alt=""
                                                    class="rounded-b-sm"
                                                    width={
                                                        getThumbnailSize(ThumbnailSizeDefault).width
                                                    }
                                                    height={
                                                        getThumbnailSize(ThumbnailSizeDefault)
                                                            .height
                                                    }
                                                />
                                                <IconButton
                                                    label="Preview"
                                                    buttonClasses="btn-sm absolute bottom-1 right-1 bg-base-100/80 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                                                    onClick={() => setPreviewId(m.id)}
                                                >
                                                    <Icon classes="icon-[ic--round-zoom-in] text-lg" />
                                                </IconButton>
                                            </div>
                                        </Show>
                                    </div>
                                </>
                            )}
                        </For>
                    </div>
                </QueryBoundary>

                <BulkEditPreview
                    items={previewItems()}
                    index={previewIndex()}
                    onIndexChange={index => setPreviewId(previewItems()[index]?.media.id)}
                    onToggle={media => toggle(media.id)}
                    onClose={() => setPreviewId(undefined)}
                    describeRestriction={media => describeRestriction(media.id)}
                />

                <ConfirmDialog
                    open={isConfirmingClear()}
                    title="Clear GPS Override"
                    confirmLabel="Clear"
                    destructive
                    onConfirm={() => void onConfirmClearOverride()}
                    onCancel={() => setIsConfirmingClear(false)}
                >
                    Remove the GPS override from {selectedIds().length} selected{" "}
                    {selectedIds().length === 1 ? "photo" : "photos"}? Each will go back to the
                    location its file recorded, if it has one.
                </ConfirmDialog>

                <ConfirmDialog
                    open={isConfirmingTakeOut()}
                    title="Take Out of Category"
                    confirmLabel="Take out"
                    destructive
                    onConfirm={onConfirmTakeOut}
                    onCancel={() => setIsConfirmingTakeOut(false)}
                >
                    Take {photos(selectedIds().length)} out of this category? Nobody it is shared
                    with will see {selectedIds().length === 1 ? "it" : "them"} here any more. No
                    photo is deleted: each stays with whoever it belongs to.
                </ConfirmDialog>

                <Show when={isMoving() && props.mediaService.getActiveCategory()}>
                    {category => (
                        <MoveDialog
                            category={category()}
                            mediaIds={selectedIds()}
                            onMoved={() => {
                                setAll(false);
                                setIsMoving(false);
                            }}
                            onClose={() => setIsMoving(false)}
                        />
                    )}
                </Show>

                <ConfirmDialog
                    open={!!pendingCategoryGroups()}
                    title="Stop Sharing Category"
                    confirmLabel="Save"
                    destructive
                    onConfirm={() => saveCategoryGroups(pendingCategoryGroups()!)}
                    onCancel={() => setPendingCategoryGroups(undefined)}
                >
                    Anyone who sees this category only through{" "}
                    {groupNames(
                        removedGroups(pendingCategoryGroups() ?? []),
                        accessGroups.data
                    ).join(" or ")}{" "}
                    will lose it, along with every photo in it. Their browser may keep photos they
                    already viewed for up to a week, and an app that already synced the category may
                    keep listing it until it syncs from scratch.
                </ConfirmDialog>

                <ConfirmDialog
                    open={isConfirmingUnrestrict()}
                    title="Unrestrict"
                    confirmLabel="Unrestrict"
                    destructive
                    onConfirm={onConfirmUnrestrict}
                    onCancel={() => setIsConfirmingUnrestrict(false)}
                >
                    Remove the restriction from {selectedIds().length} selected{" "}
                    {selectedIds().length === 1 ? "photo" : "photos"}? Each will be visible to
                    everyone who can see its category.
                </ConfirmDialog>

                <ConfirmDialog
                    open={!!pendingLockoutGroups()}
                    title="Hide from Admins?"
                    confirmLabel="Restrict"
                    destructive
                    onConfirm={() => restrict(pendingLockoutGroups()!)}
                    onCancel={() => setPendingLockoutGroups(undefined)}
                >
                    Without the {AdminGroup} group, you will only see these photos if you are in one
                    of the groups you chose. If you are not, they will drop out of this category for
                    you too - though they stay listed here under Restricted Photos, where the
                    restriction can be changed or removed.
                </ConfirmDialog>
            </Layout>
        </Show>
    );
};

export default ViewBulkEdit;
