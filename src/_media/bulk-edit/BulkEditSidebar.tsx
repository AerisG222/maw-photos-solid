import { Component, For, Show } from "solid-js";

import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";

import InfoCard from "../../_components/inspector/InspectorCard";
import SidePanel from "../../_components/overlay/SidePanel";
import BulkEditFilterCard, { BulkEditFilter } from "./BulkEditFilterCard";
import BulkEditGpsCard from "./BulkEditGpsCard";
import BulkEditAccessCard from "./BulkEditAccessCard";
import BulkEditCategoryAccessCard from "./BulkEditCategoryAccessCard";
import SelectionScope from "./SelectionScope";

interface Props {
    // each brings its own cards; the filter is for both
    canEditGps: boolean;
    // who sees the photos, and who sees the category: its owner has a screen of their own for that
    canRestrict: boolean;
    canShare: boolean;
    canTakeOut: boolean;
    onTakeOut: () => void;
    isTakeOutPending: boolean;
    // why they were not taken out
    takeOutMessage?: string | undefined;
    // opens the dialog that asks where to
    onMove: () => void;
    onSave: (gps: GpsCoordinate) => void;
    onClearOverride: () => void;
    // why the last gps edit was not saved
    gpsMessage?: string | undefined;
    selectedCount: number;
    selectedNotShownCount: number;
    filter: BulkEditFilter;
    onFilterChange: (filter: BulkEditFilter) => void;
    isGrouped: boolean;
    onGroupedChange: (isGrouped: boolean) => void;
    hiddenCount: number;
    onSelectAll: () => void;
    onDeselectAll: () => void;
    onPreviousMissingGps: () => void;
    onNextMissingGps: () => void;
    hasPreviousMissingGps: boolean;
    hasNextMissingGps: boolean;
    groups: Group[] | undefined;
    adminGroupId: Uuid | undefined;
    onRestrict: (groups: Uuid[]) => void;
    onClearRestriction: () => void;
    isRestrictionPending: boolean;
    restrictionMessages: string[];
    categoryGroups: Uuid[] | undefined;
    onSaveCategoryGroups: (groups: Uuid[]) => void;
    isCategoryGroupsPending: boolean;
    categoryGroupsMessages: string[];
}

/*
   Bulk edit's tools, in the same panel the Inspector uses.

   This was a second copy of what the Inspector had been before it learned to be
   three shapes: a hard `w-[500px]` handed to the layout's sidebar slot. In flow
   on a 390px viewport that stretched the layout's bottom row to the height of
   the cards and squeezed the chrome beside it to nothing.

   It only ever renders docked now - the view itself is not offered anywhere the
   panel would have to overlay, because reading a selection while typing
   coordinates for it needs both on screen at once. So there is no open state
   and no rail: `SidePanel` is here for the one shape, and for not being a
   second implementation of it.
*/
const BulkEditSidebar: Component<Props> = props => {
    const allCards = [
        {
            isOffered: () => true,
            title: "Filter/Selection Tools",
            icon: "icon-[ic--round-filter-alt]",
            component: () => (
                <BulkEditFilterCard
                    canShare={props.canRestrict}
                    onSelectAll={props.onSelectAll}
                    onDeselectAll={props.onDeselectAll}
                    selectedCount={props.selectedCount}
                    selectedNotShownCount={props.selectedNotShownCount}
                    onPreviousMissingGps={props.onPreviousMissingGps}
                    onNextMissingGps={props.onNextMissingGps}
                    hasPreviousMissingGps={props.hasPreviousMissingGps}
                    hasNextMissingGps={props.hasNextMissingGps}
                    filter={props.filter}
                    onFilterChange={props.onFilterChange}
                    isGrouped={props.isGrouped}
                    onGroupedChange={props.onGroupedChange}
                    hiddenCount={props.hiddenCount}
                />
            )
        },
        {
            isOffered: () => props.canEditGps,
            title: "GPS",
            icon: "icon-[ic--round-place]",
            component: () => (
                <BulkEditGpsCard
                    onSave={props.onSave}
                    onClearOverride={props.onClearOverride}
                    message={props.gpsMessage}
                    selectedCount={props.selectedCount}
                />
            )
        },
        {
            isOffered: () => props.canRestrict,
            // who may see the selected photos, within the category
            title: "Photo Access",
            icon: "icon-[ic--round-lock]",
            component: () => (
                <BulkEditAccessCard
                    groups={props.groups}
                    adminGroupId={props.adminGroupId}
                    onRestrict={props.onRestrict}
                    onClearRestriction={props.onClearRestriction}
                    selectedCount={props.selectedCount}
                    isPending={props.isRestrictionPending}
                    messages={props.restrictionMessages}
                />
            )
        },
        {
            isOffered: () => props.canShare,
            title: "Category Access",
            icon: "icon-[ic--round-folder-shared]",
            component: () => (
                <BulkEditCategoryAccessCard
                    groups={props.groups}
                    categoryGroups={props.categoryGroups}
                    onSave={props.onSaveCategoryGroups}
                    isPending={props.isCategoryGroupsPending}
                    messages={props.categoryGroupsMessages}
                />
            )
        },
        {
            // whoever may take them out may put them in another category of theirs
            isOffered: () => props.canTakeOut,
            title: "Move",
            icon: "icon-[ic--round-drive-file-move]",
            component: () => (
                <div class="mx-4">
                    <SelectionScope count={props.selectedCount} />
                    <button
                        type="button"
                        class="btn btn-sm btn-outline"
                        disabled={props.selectedCount === 0}
                        onClick={() => props.onMove()}
                    >
                        Move to another category
                    </button>
                </div>
            )
        },
        {
            isOffered: () => props.canTakeOut,
            title: "Take Out",
            icon: "icon-[ic--round-folder-off]",
            component: () => (
                <div class="mx-4">
                    <SelectionScope count={props.selectedCount} />
                    <button
                        type="button"
                        class="btn btn-sm btn-error btn-outline"
                        disabled={props.selectedCount === 0 || props.isTakeOutPending}
                        onClick={() => props.onTakeOut()}
                    >
                        Take out of category
                    </button>
                    <Show when={props.takeOutMessage}>
                        <p role="alert" class="mt-2 text-sm text-error">
                            {props.takeOutMessage}
                        </p>
                    </Show>
                </div>
            )
        }
    ];
    const cards = () => allCards.filter(card => card.isOffered());

    return (
        <div class="flex">
            <SidePanel open onClose={() => undefined} title="Bulk Edit Tools">
                <For each={cards()}>
                    {card => (
                        <InfoCard title={card.title} icon={card.icon}>
                            {card.component()}
                        </InfoCard>
                    )}
                </For>
            </SidePanel>
        </div>
    );
};

export default BulkEditSidebar;
