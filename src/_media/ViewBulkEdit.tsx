import { Component, For, Show, createMemo, createSignal, onCleanup, createEffect } from "solid-js";
import { useGoTo } from "./services/_navigation";

import { Media } from "../_models/Media";
import { GpsCoordinate } from "../_models/GpsCoordinate";
import { ThumbnailSizeDefault, getThumbnailSize } from "../_models/ThumbnailSize";
import { MediaViewGrid } from "../_models/MediaView";
import { Uuid } from "../_models/Uuid";
import { getMediaTeaserUrl } from "../_models/utils/MediaUtils";
import { copyGps } from "../_models/utils/GpsUtils";
import { IMapsMediaService } from "./services/IMapsMediaService";
import { afterSuccess } from "../_contexts/api/afterSuccess";
import { useMediaContext } from "../_contexts/api/MediaContext";
import { useCategoriesContext } from "../_contexts/api/CategoriesContext";
import { describeError } from "../_contexts/api/ApiError";
import {
    MediaRestrictionProblem,
    describeCategoryRolesProblem,
    describeRestrictionProblem,
    getRestrictionProblems
} from "../_models/MediaRestrictionProblem";
import { RestrictedMedia } from "../_models/RestrictedMedia";
import { AdminRole, excludesAdmin } from "./access/_restriction";

import Toolbar from "./Toolbar";
import Layout from "../_components/layout/Layout";
import StickyCategoryHeader from "../_components/categories/StickyCategoryHeader";
import BulkEditSidebar from "./bulk-edit/BulkEditSidebar";
import { BulkEditFilter } from "./bulk-edit/BulkEditFilterCard";
import ConfirmDialog from "../_components/overlay/ConfirmDialog";
import Icon from "../_components/icon/Icon";
import IconButton from "../_components/icon/IconButton";
import AsyncBoundary from "../_components/state/AsyncBoundary";
import SkeletonGrid from "../_components/loading/SkeletonGrid";
import BulkEditPreview from "./bulk-edit/BulkEditPreview";
import { findMissingGps } from "./bulk-edit/_missingGps";
import { usePanelShape } from "../_components/overlay/SidePanel";

/*
   A photo on offer for selection. Most come from the category's media; a photo
   restricted to roles this admin does not hold is not among those - it is
   hidden from them like anyone else - so it comes from the restrictions list
   instead, with no image to show, since /assets would refuse it.
*/
interface SelectableMedia {
    id: Uuid;
    isSelected: boolean;
    imageUrl: string | undefined;
    slug: string;
    isHiddenFromYou: boolean;
    // what the preview opens - absent for a photo hidden from you
    media: Media | undefined;
}

interface Props {
    mediaService: IMapsMediaService;
    // answered in the content area, so the toolbar and sidebar stay - see ViewGrid
    isLoading?: boolean;
    loadError?: unknown;
    onRetry?: () => void;
}

const ViewBulkEdit: Component<Props> = props => {
    const {
        bulkGpsOverrideMutation,
        bulkClearGpsOverrideMutation,
        rolesQuery,
        categoryRestrictionsQuery,
        bulkSetMediaRolesMutation,
        bulkClearMediaRolesMutation
    } = useMediaContext(); // todo: add to service
    const { categoryRolesQuery, setCategoryRolesMutation } = useCategoriesContext();
    const roles = rolesQuery();
    const activeCategoryId = () => props.mediaService.getActiveCategory()?.id;
    // eslint-disable-next-line solid/reactivity -- an accessor handed to a query factory, which reads it inside its own tracked options
    const restrictions = categoryRestrictionsQuery(activeCategoryId);
    // eslint-disable-next-line solid/reactivity -- as above
    const categoryRoles = categoryRolesQuery(activeCategoryId);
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
       open. Same shape as the admin check on the route itself - see
       category/_routeTree.tsx - leave, rather than render something that cannot
       do its job.
    */
    createEffect(docked, isDocked => {
        if (!isDocked) {
            goTo(props.mediaService.getEntryLinkByView(MediaViewGrid), { replace: true });
        }
    });
    const [media, setMedia] = createSignal<SelectableMedia[]>([]);
    const [filter, setFilter] = createSignal<BulkEditFilter>("all");
    const [isConfirmingClear, setIsConfirmingClear] = createSignal(false);
    // the roles waiting on an answer to "hide these from admins?"
    const [pendingLockoutRoles, setPendingLockoutRoles] = createSignal<string[]>();
    const [isConfirmingUnrestrict, setIsConfirmingUnrestrict] = createSignal(false);
    // the category roles waiting on an answer to "take this category from them?"
    const [pendingCategoryRoles, setPendingCategoryRoles] = createSignal<string[]>();
    // the photo open in the preview, by id so a refetch beneath it does not move it
    const [previewId, setPreviewId] = createSignal<Uuid>();

    const buildSelectableMedia = (media: Media, isSelected: boolean): SelectableMedia => ({
        id: media.id,
        imageUrl: getMediaTeaserUrl(media)!,
        slug: media.slug,
        isHiddenFromYou: false,
        media,
        isSelected
    });

    const buildHiddenMedia = (
        restricted: RestrictedMedia,
        isSelected: boolean
    ): SelectableMedia => ({
        id: restricted.mediaId,
        imageUrl: undefined,
        slug: restricted.mediaSlug,
        isHiddenFromYou: true,
        media: undefined,
        isSelected
    });

    // the restriction on each restricted photo here, for the badges and the filter
    const restrictionById = () =>
        new Map((restrictions.data ?? []).map(r => [r.mediaId, r] as const));

    const hiddenCount = () => (restrictions.data ?? []).filter(r => !r.isVisibleToYou).length;
    const onSave = async (gps: GpsCoordinate) => {
        const mediaToUpdate = media()
            .filter(p => p.isSelected)
            .map(x => x.id);

        // assume success - make sure photos that may be removed from view are not still tracked as
        // participating in a future edit
        setAll(false);

        await bulkGpsOverrideMutation.mutate({
            mediaIds: mediaToUpdate,
            gpsCoordinate: gps
        });
    };

    const selectedIds = () =>
        media()
            .filter(m => m.isSelected)
            .map(m => m.id);

    // chosen, and so in scope for the next edit, but filtered off the screen
    const selectedNotShownCount = () => {
        const shown = new Set(mediaToShow().map(m => m.id));

        return media().filter(m => m.isSelected && !shown.has(m.id)).length;
    };

    const onConfirmClearOverride = async () => {
        const mediaToClear = selectedIds();

        // as with a save: the cleared photos may leave the "with an override" view
        setAll(false);
        setIsConfirmingClear(false);

        await bulkClearGpsOverrideMutation.mutate({ mediaIds: mediaToClear });
    };

    /*
       Unlike a gps save, the selection is kept until the server agrees: a
       restriction is all or nothing, and a refused one comes back naming each
       photo that stopped it. Those are marked in the grid, so the admin can
       deselect them - or go change the teaser - and try again with the rest
       still chosen.
    */
    const restrict = (roles: string[]) => {
        setPendingLockoutRoles(undefined);
        bulkClearMediaRolesMutation.reset();
        setCategoryRolesMutation.reset();

        afterSuccess(bulkSetMediaRolesMutation.mutate({ mediaIds: selectedIds(), roles }), () =>
            setAll(false)
        );
    };

    const onRestrict = (roles: string[]) => {
        if (excludesAdmin(roles)) {
            setPendingLockoutRoles(roles);
        } else {
            restrict(roles);
        }
    };

    const onConfirmUnrestrict = () => {
        setIsConfirmingUnrestrict(false);
        bulkSetMediaRolesMutation.reset();
        setCategoryRolesMutation.reset();

        afterSuccess(bulkClearMediaRolesMutation.mutate({ mediaIds: selectedIds() }), () =>
            setAll(false)
        );
    };

    const restrictionProblems = () => getRestrictionProblems(bulkSetMediaRolesMutation.error);
    const categoryRolesProblems = () => getRestrictionProblems(setCategoryRolesMutation.error);

    /*
       What to say on each photo that stopped the last change, for marking it in
       the grid. Both kinds of refusal can name photos: a selection that could
       not be restricted, and restricted photos that depend on a role being taken
       away from the category. Only the latest attempt's are ever present - each
       card clears the other's refusal when it acts.
    */
    const messagesByMedia = () => {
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
        add(categoryRolesProblems(), describeCategoryRolesProblem);

        return byMedia;
    };

    const countPhotos = (problems: MediaRestrictionProblem[]) =>
        new Set(problems.filter(p => p.mediaId).map(p => p.mediaId)).size;

    /*
       A refusal in words: problems with the request itself said outright, and
       those that belong to a photo summarized here and spelled out on the photo.
    */
    const describeRefusal = (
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
        describeRefusal(
            bulkSetMediaRolesMutation.error ?? bulkClearMediaRolesMutation.error,
            restrictionProblems(),
            describeRestrictionProblem,
            count =>
                `Nothing was changed. ${photos(count)} could not be restricted - ${outlined(count)}`
        );

    const categoryRolesMessages = () =>
        describeRefusal(
            setCategoryRolesMutation.error,
            categoryRolesProblems(),
            describeCategoryRolesProblem,
            count =>
                `Nothing was changed. ${photos(count)} restricted to a role you removed - ${outlined(count)} Change ${count === 1 ? "its" : "their"} restriction first.`
        );

    const describeProblems = (id: Uuid) => messagesByMedia().get(id)?.join(" ");

    const saveCategoryRoles = (roles: string[]) => {
        const categoryId = activeCategoryId();

        setPendingCategoryRoles(undefined);
        bulkSetMediaRolesMutation.reset();
        bulkClearMediaRolesMutation.reset();

        if (categoryId) {
            void setCategoryRolesMutation.mutate({ categoryId, roles });
        }
    };

    /*
       Taking a role away takes the whole category from everyone who saw it
       through that role, so that is asked about. Granting one is not.
    */
    const removedRoles = (roles: string[]) =>
        (categoryRoles.data ?? []).filter(role => !roles.includes(role));

    const onSaveCategoryRoles = (roles: string[]) => {
        if (removedRoles(roles).length > 0) {
            setPendingCategoryRoles(roles);
        } else {
            saveCategoryRoles(roles);
        }
    };

    const setAll = (doSelect: boolean) => {
        setMedia(media =>
            media.map(m => {
                if (m.isSelected === doSelect) {
                    return m;
                }

                return { ...m, isSelected: doSelect };
            })
        );
    };

    // only what is on screen - with the gps filter on, the hidden photos already
    // have a location, and selecting them would overwrite it on the next save
    const selectAllShown = () => {
        const shown = new Set(mediaToShow().map(m => m.id));

        setMedia(media =>
            media.map(m => (shown.has(m.id) && !m.isSelected ? { ...m, isSelected: true } : m))
        );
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

    const onItemClick = (id: Uuid, evt: MouseEvent) => {
        setCurrentId(id);
        setIsStepped(false);

        const shown = mediaToShow();
        const anchorIndex = shown.findIndex(m => m.id === rangeAnchorId());
        const anchor = shown[anchorIndex];
        const index = shown.findIndex(m => m.id === id);

        if (!evt.shiftKey || !anchor || index === -1) {
            setRangeAnchorId(id);
            toggle(id);
            return;
        }

        const doSelect = anchor.isSelected;
        const range = new Set(
            shown
                .slice(Math.min(anchorIndex, index), Math.max(anchorIndex, index) + 1)
                .map(m => m.id)
        );

        setMedia(media =>
            media.map(m =>
                range.has(m.id) && m.isSelected !== doSelect ? { ...m, isSelected: doSelect } : m
            )
        );
    };

    const toggle = (id: Uuid) => {
        setMedia(prev =>
            prev.map(m => {
                if (m.id === id) {
                    return { ...m, isSelected: !m.isSelected };
                }

                return m;
            })
        );
    };

    /*
       Rebuilt as the media or the restrictions arrive, keeping whatever was
       selected that is still here - the two land separately, and the second
       should not throw away a selection made after the first.
    */
    createEffect(
        () =>
            [
                props.mediaService.getMediaList(),
                (restrictions.data ?? []).filter(r => !r.isVisibleToYou)
            ] as const,
        ([list, hidden]) => {
            setMedia(prev => {
                const selected = new Set(prev.filter(m => m.isSelected).map(m => m.id));

                return [
                    ...list.map(m => buildSelectableMedia(m, selected.has(m.id))),
                    ...hidden.map(r => buildHiddenMedia(r, selected.has(r.mediaId)))
                ];
            });
        }
    );

    /*
       A photo hidden from you only appears under the restricted filter. It is
       there to have its restriction changed; the gps filters know nothing of
       it, and a select-all for a gps edit should not reach it.
    */
    const mediaToShow = () => {
        const current = filter();

        if (current === "restricted") {
            const restricted = restrictionById();

            return media().filter(m => restricted.has(m.id));
        }

        const visible = media().filter(m => !m.isHiddenFromYou);

        if (current === "all") {
            return visible;
        }

        const withGps = props.mediaService.mediaWithGps();

        if (current === "withoutGps") {
            const ids = new Set(withGps.map(x => x.media.id));

            return visible.filter(m => !ids.has(m.id));
        }

        const ids = new Set(withGps.filter(x => x.gps.override).map(x => x.media.id));

        return visible.filter(m => ids.has(m.id));
    };

    /*
       What the preview steps through: the photos on screen, in their order,
       less any hidden from you - there is no image of those to show.
    */
    const previewItems = () =>
        mediaToShow()
            .filter(m => !!m.media)
            .map(m => ({ media: m.media!, isSelected: m.isSelected }));

    // closes itself if the photo leaves the grid - a filter change, or a refetch
    const previewIndex = () => {
        const id = previewId();
        const index = id ? previewItems().findIndex(item => item.media.id === id) : -1;

        return index === -1 ? undefined : index;
    };

    // each photo's location to copy - the override where there is one, else what the file recorded
    const gpsById = createMemo(
        () =>
            new Map(
                props.mediaService
                    .mediaWithGps()
                    .map(x => [x.media.id, props.mediaService.preferredGpsLocation(x)] as const)
            )
    );

    // the photo whose location was last copied, and whether it took - shown on its button for a moment
    const [copyResult, setCopyResult] = createSignal<{ id: Uuid; copied: boolean }>();
    let copyResultTimer: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => clearTimeout(copyResultTimer));

    const copyLocation = async (id: Uuid, gps: GpsCoordinate) => {
        const copied = await copyGps(gps);

        setCopyResult({ id, copied });
        clearTimeout(copyResultTimer);
        copyResultTimer = setTimeout(() => setCopyResult(undefined), 1500);
    };

    const copyLabel = (id: Uuid) => {
        const result = copyResult();

        if (result?.id !== id) {
            return "Copy Location";
        }

        return result.copied ? "Copied" : "Copy Failed";
    };

    const copyIcon = (id: Uuid) => {
        const result = copyResult();

        if (result?.id !== id) {
            return "icon-[ic--round-content-copy]";
        }

        return result.copied ? "icon-[ic--round-check]" : "icon-[ic--round-error-outline]";
    };

    const describeRestriction = (id: Uuid) => {
        const restriction = restrictionById().get(id);

        if (!restriction) {
            return undefined;
        }

        return restriction.isVisibleToYou
            ? `Restricted to ${restriction.roles.join(", ")}`
            : `Restricted to ${restriction.roles.join(", ")} - hidden from you`;
    };

    return (
        // admins only - the route refuses anybody else before this exists, see category/_routeTree.tsx
        <Show when={docked()}>
            <Layout
                toolbar={
                    <Toolbar
                        mediaService={props.mediaService}
                        activeCategory={props.mediaService.getActiveCategory()}
                        activeMedia={props.mediaService.getActiveMedia()}
                    />
                }
                sidebar={
                    <BulkEditSidebar
                        onSave={onSave}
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
                        hiddenCount={hiddenCount()}
                        roles={roles.data}
                        onRestrict={onRestrict}
                        onClearRestriction={() => setIsConfirmingUnrestrict(true)}
                        isRestrictionPending={
                            bulkSetMediaRolesMutation.isPending ||
                            bulkClearMediaRolesMutation.isPending
                        }
                        restrictionMessages={[
                            ...(restrictions.isError
                                ? [
                                      `Could not tell which photos are restricted. ${describeError(restrictions.error)}`
                                  ]
                                : []),
                            ...restrictionMessages()
                        ]}
                        categoryRoles={categoryRoles.data}
                        onSaveCategoryRoles={onSaveCategoryRoles}
                        isCategoryRolesPending={setCategoryRolesMutation.isPending}
                        categoryRolesMessages={[
                            ...(categoryRoles.isError
                                ? [
                                      `Could not load who this category is shared with. ${describeError(categoryRoles.error)}`
                                  ]
                                : []),
                            ...categoryRolesMessages()
                        ]}
                    />
                }
            >
                <AsyncBoundary
                    error={props.loadError}
                    onRetry={props.onRetry}
                    errorTitle="Could not load this category"
                    when={!props.isLoading}
                    skeleton={<SkeletonGrid />}
                >
                    <StickyCategoryHeader category={props.mediaService.getActiveCategory()} />

                    <div ref={grid} class="listing-flow mb-4">
                        <For each={mediaToShow()}>
                            {m => (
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
                                                !m.isSelected && !messagesByMedia().has(m.id),
                                            // chosen: what the next edit will change
                                            "border-primary ring-1 ring-primary":
                                                m.isSelected && !messagesByMedia().has(m.id),
                                            "bg-primary/15": m.isSelected,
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
                                            checked={m.isSelected}
                                            // the click on the photo around it decides the state - left to
                                            // itself the box would flip even when a shift-click range does not
                                            onClick={evt => evt.preventDefault()}
                                        />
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
                                                <span class="truncate max-w-full">{m.slug}</span>
                                                <span>Hidden from you</span>
                                            </div>
                                        }
                                    >
                                        {/* preview shows on hover, or when tabbed to; copy always shows, marking a photo with a location */}
                                        <div class="relative group">
                                            <img
                                                src={m.imageUrl}
                                                /* the checkbox beside it carries the meaning */
                                                alt=""
                                                class="rounded-b-sm"
                                                width={getThumbnailSize(ThumbnailSizeDefault).width}
                                                height={
                                                    getThumbnailSize(ThumbnailSizeDefault).height
                                                }
                                            />
                                            <Show when={gpsById().get(m.id)}>
                                                {gps => (
                                                    <IconButton
                                                        label={copyLabel(m.id)}
                                                        buttonClasses="btn-sm absolute bottom-1 left-1 bg-base-100/80"
                                                        onClick={() =>
                                                            void copyLocation(m.id, gps())
                                                        }
                                                    >
                                                        <Icon
                                                            classes={`${copyIcon(m.id)} text-base`}
                                                        />
                                                    </IconButton>
                                                )}
                                            </Show>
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
                            )}
                        </For>
                    </div>
                </AsyncBoundary>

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
                    open={!!pendingCategoryRoles()}
                    title="Stop Sharing Category"
                    confirmLabel="Save"
                    destructive
                    onConfirm={() => saveCategoryRoles(pendingCategoryRoles()!)}
                    onCancel={() => setPendingCategoryRoles(undefined)}
                >
                    Anyone who sees this category only as{" "}
                    {removedRoles(pendingCategoryRoles() ?? []).join(" or ")} will lose it, along
                    with every photo in it. Their browser may keep photos they already viewed for up
                    to a week, and an app that already synced the category may keep listing it until
                    it syncs from scratch.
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
                    open={!!pendingLockoutRoles()}
                    title="Hide from Admins?"
                    confirmLabel="Restrict"
                    destructive
                    onConfirm={() => restrict(pendingLockoutRoles()!)}
                    onCancel={() => setPendingLockoutRoles(undefined)}
                >
                    Without the {AdminRole} role, you will only see these photos if you hold one of
                    the roles you chose. If you do not, they will drop out of this category for you
                    too - though they stay listed here under Restricted Photos, where the
                    restriction can be changed or removed.
                </ConfirmDialog>
            </Layout>
        </Show>
    );
};

export default ViewBulkEdit;
