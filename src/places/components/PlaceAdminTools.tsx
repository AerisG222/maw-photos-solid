import { Component, For, Show, useContext } from "solid-js";
import { DropdownMenu } from "@kobalte/core/dropdown-menu";

import { AuthContext } from "../../_contexts/AuthContext";
import { getParentPlaceKinds, Place } from "../../_models/Place";

import Icon from "../../_components/icon/Icon";
import PlaceCoverDialog from "./PlaceCoverDialog";
import PlaceMergeDialog from "./PlaceMergeDialog";
import PlaceMoveDialog from "./PlaceMoveDialog";
import ShortcutWrapper from "../../_components/shortcuts/ShortcutWrapper";

// the correction open for a place, if any
export type PlaceAdminTool = "cover" | "move" | "merge";

/*
   The corrections an admin makes to a place - its cover, where it sits in the
   tree, and folding a duplicate into it.

   One menu, attached to the place it changes: on each place's card, and inside
   the last rung of the chain for the place a page is on - the tree below the root, and a
   place's photographs and categories. The chain is on every one of those pages,
   so a leaf, which has no page of its own and whose tile goes straight to its
   photographs, is reached the same way as every other place.

   This replaced two earlier attempts. First an Edit mode on the places screen,
   which had to be turned on before drilling down and was the only way to reach a
   leaf's tools. Then the same tools always shown in the toolbar - beside a cover
   button on every card, where two identical buttons on one screen changed two
   different places with nothing to say which. Attached to the place, a menu says
   what it acts on by where it is.

   Two parts, because the page holds which is open and for which place: a card's
   menu lives inside a virtualized listing, where a dialog would be unmounted
   with the card once it scrolled away.

   Shown only to admins. The API and the database refuse everybody else anyway;
   this only keeps them from being offered corrections that would be refused.
*/

const useIsAdmin = () => {
    const [auth] = useContext(AuthContext);

    return () => !!auth.accountStatus?.isAdmin;
};

// drawn to match what it sits in: a badge over the picture, or the last rung of the chain
const triggerClass = {
    card:
        "pointer-events-auto flex items-center justify-center w-7 h-6 rounded-sm bg-base-100/80 text-base-content " +
        "hover:bg-primary hover:text-primary-content transition-colors duration-150 ease-out",
    chain:
        "flex items-center justify-center -mr-1 w-6 h-6 rounded-sm font-normal " +
        "hover:bg-primary hover:text-primary-content transition-colors duration-150 ease-out " +
        "disabled:opacity-40"
};

const itemClass =
    "flex items-center gap-2 px-3 py-2 text-body cursor-pointer rounded-field " +
    "data-highlighted:bg-secondary data-highlighted:text-secondary-content outline-none";

interface MenuProps {
    place: Place | undefined;
    open: (tool: PlaceAdminTool) => void;
    // where the trigger sits - over a card's picture, or inside the chain's last rung
    placement: "card" | "chain";
    /*
       Whether the keys answer for this place. Only the page's own place, at the
       end of the chain: a listing has many cards, and a key cannot say which.
    */
    shortcuts?: boolean;
}

export const PlaceAdminMenu: Component<MenuProps> = props => {
    const isAdmin = useIsAdmin();
    const name = () => props.place?.name ?? "this place";

    /*
       Whether there is anywhere to move it. A country sits at the root and
       nothing ranks above it, so Move would open on a dialog that could only say
       so - left out of the menu instead, and its key left unbound.
    */
    const canMove = () => !!props.place && getParentPlaceKinds(props.place.kind).length > 0;

    const allTools: { tool: PlaceAdminTool; icon: string; label: () => string; key: string }[] = [
        {
            tool: "cover",
            icon: "icon-[ic--round-photo-camera]",
            label: () => (props.place?.coverUrl ? "Replace Cover" : "Choose Cover"),
            key: "c"
        },
        { tool: "move", icon: "icon-[ic--round-drive-file-move]", label: () => "Move", key: "m" },
        { tool: "merge", icon: "icon-[ic--round-merge-type]", label: () => "Merge", key: "g" }
    ];
    const tools = () => allTools.filter(entry => entry.tool !== "move" || canMove());

    /*
       Kept from reaching the link around it: in the chain the trigger sits inside
       the last rung, and a click that opened the menu must not also follow it.
       The menu too - it is portaled out of the rung in the page, but Solid hands
       its clicks on up through it all the same, so picking an item also followed
       the link.
    */
    const keepFromLink = (evt: MouseEvent) => {
        evt.preventDefault();
        evt.stopPropagation();
    };

    return (
        <Show when={isAdmin()}>
            <Show when={props.shortcuts}>
                <ShortcutWrapper
                    name="Choose This Place's Cover"
                    shortcutKeys={["c"]}
                    disabled={!props.place}
                    clickHandler={() => props.open("cover")}
                />
                <ShortcutWrapper
                    name="Move This Place"
                    shortcutKeys={["m"]}
                    disabled={!canMove()}
                    clickHandler={() => props.open("move")}
                />
                <ShortcutWrapper
                    name="Merge This Place With Another"
                    shortcutKeys={["g"]}
                    disabled={!props.place}
                    clickHandler={() => props.open("merge")}
                />
            </Show>

            <DropdownMenu>
                <DropdownMenu.Trigger
                    class={triggerClass[props.placement]}
                    disabled={!props.place}
                    title={`Change ${name()}`}
                    aria-label={`Change ${name()}`}
                    onClick={keepFromLink}
                >
                    <Icon classes="icon-[ic--round-more-horiz] text-lg" />
                </DropdownMenu.Trigger>

                <DropdownMenu.Portal>
                    <DropdownMenu.Content
                        class="z-50 min-w-48 bg-base-100 rounded-box p-1 elev-overlay"
                        onClick={keepFromLink}
                    >
                        <For each={tools()}>
                            {entry => (
                                <DropdownMenu.Item
                                    class={itemClass}
                                    onSelect={() => props.open(entry.tool)}
                                >
                                    <Icon classes={entry.icon} />
                                    <span class="grow">{entry.label()}</span>
                                    <Show when={props.shortcuts}>
                                        <kbd class="kbd kbd-xs">{entry.key}</kbd>
                                    </Show>
                                </DropdownMenu.Item>
                            )}
                        </For>
                    </DropdownMenu.Content>
                </DropdownMenu.Portal>
            </DropdownMenu>
        </Show>
    );
};

interface DialogsProps {
    /*
       Read from the query that holds it, not copied when a dialog opens: choosing
       a cover patches the cached place, and that is how the cover dialog sees
       the copy it just published.
    */
    place: Place | undefined;
    tool: PlaceAdminTool | undefined;
    onClose: () => void;
    // after a merge - a page showing the place that was deleted goes to where it went
    onMerged?: (survivor: Place, removed: Place) => void;
}

export const PlaceAdminDialogs: Component<DialogsProps> = props => {
    const isAdmin = useIsAdmin();
    const placeFor = (tool: PlaceAdminTool) => (props.tool === tool ? props.place : undefined);

    return (
        <Show when={isAdmin()}>
            <PlaceCoverDialog place={placeFor("cover")} onClose={() => props.onClose()} />

            <PlaceMoveDialog place={placeFor("move")} onClose={() => props.onClose()} />

            <PlaceMergeDialog
                place={placeFor("merge")}
                onClose={() => props.onClose()}
                onMerged={(survivor, removed) => props.onMerged?.(survivor, removed)}
            />
        </Show>
    );
};
