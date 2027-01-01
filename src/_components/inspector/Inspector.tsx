import { Component, For, Show, useContext } from "solid-js";
import { Dynamic } from "@solidjs/web";

import { AuthContext } from "../../_contexts/AuthContext";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { useEditsCategory, useRunsCategory } from "../../_contexts/api/sharing";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { InspectorCardIdType } from "../../_models/InspectorCard";
import { MediaView } from "../../_models/MediaView";
import { InspectorContext, applicableCards, applicableCategoryCards } from "./registry";

import EmptyState from "../state/EmptyState";
import QueryBoundary from "../state/QueryBoundary";
import InspectorCard from "./InspectorCard";
import InspectorRail from "./InspectorRail";
import SidePanel, { usePanelShape } from "../overlay/SidePanel";
import InspectorRailButton from "./InspectorRailButton";
import ToolbarDivider from "../toolbar/ToolbarDivider";

interface Props {
    // which view is asking, so a card that would say nothing here can bow out
    view: MediaView;
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
    // the feed is that category, rather than one crossing many
    isCategoryFeed?: boolean;
    mediaElement?: HTMLImageElement | HTMLVideoElement | undefined;
    requestMoveNext?: () => void;
}

/*
   Everything about the photograph you are looking at, wherever you are looking
   at it.

   This was the detail view's sidebar, and only the detail view's: comments,
   EXIF, the histogram, the minimap and the editing tools existed on exactly one
   screen, so browsing a grid and wanting to know when something was taken meant
   leaving the grid. That was the complaint this whole rework started from.

   Nothing here knows which view it is in beyond asking each card whether it
   applies - the minimap steps aside on the map, the histogram where there is no
   image element to read - so mounting it somewhere new costs one line.

   The open cards are one ordered list in the media store rather than eight
   booleans, which is what lets the arrangement travel with the reader instead of
   belonging to the screen.

   Three shapes, one panel. Wide enough for both and it sits beside the
   photograph; narrower and it comes over the right-hand side; on a phone it
   rises from the bottom. It was a fixed 500px column before, on a viewport that
   can be 390px wide - which is to say it was unusable on a phone, so it was
   simply never mounted there.
*/
const Inspector: Component<Props> = props => {
    const [authContext] = useContext(AuthContext);
    const [settings, { updateMedia, toggleInspectorCard }] = useContext(MediaSettingsContext);
    const { docked } = usePanelShape();
    // only while browsing one: a feed crosses a category with nearly every photo
    const browsedId = () => (props.isCategoryFeed ? props.activeCategory?.id : undefined);
    const runsCategory = useRunsCategory(browsedId);
    const editsCategory = useEditsCategory(browsedId);

    const context = (): InspectorContext => ({
        view: props.view,
        media: props.activeMedia,
        category: props.activeCategory,
        accountStatus: authContext.accountStatus,
        runsCategory: runsCategory(),
        editsCategory: editsCategory(),
        hasMediaElement: !!props.mediaElement
    });
    const cards = () => applicableCards(context());
    const categoryCards = () => applicableCategoryCards(context());

    const isOpen = (id: InspectorCardIdType) => settings.inspectorCards.includes(id);

    /*
       No key of their own. Eight single letters used to open eight cards, and
       four of them meant something else elsewhere in the application - `c` was
       also a place's cover, `e` an edit mode, `o` the people sort. `i` opens the
       panel and the chooser is focusable, so a card is two keystrokes rather
       than one and no letter has to mean two things.
    */
    const cardButtons = (withLabel = false) => (
        <For each={[...categoryCards(), ...cards()]}>
            {card => (
                <InspectorRailButton
                    withLabel={withLabel}
                    disabled={!settings.inspectorOpen}
                    name={card.title}
                    tooltip={card.title}
                    icon={card.icon}
                    clickHandler={() =>
                        settings.inspectorOpen ? toggleInspectorCard(card.id) : undefined
                    }
                    active={settings.inspectorOpen && isOpen(card.id)}
                />
            )}
        </For>
    );

    return (
        <div class="flex">
            <SidePanel
                open={settings.inspectorOpen}
                onClose={() => updateMedia({ inspectorOpen: false })}
                title="Inspector"
                /*
                   The chooser goes with the panel in both overlaid shapes,
                   because both of them cover the rail that would otherwise hold
                   it - the phone sheet spans the bottom bar, the tablet overlay
                   sits on the right-hand strip. SidePanel draws it only when it
                   is not docked; the rail keeps its own copy for when it is.
                */
                chooser={cardButtons(true)}
            >
                {/*
                    Every card but the category's own is about one photograph, and reaches into it
                    without checking - the detail view could only ever render
                    them with one open, so none of them had to. A grid or a map
                    can be looked at with nothing selected at all, which is a
                    state the panel has to answer rather than crash on.
                */}
                <Show
                    when={props.activeMedia}
                    fallback={
                        <Show
                            when={categoryCards().some(card => isOpen(card.id))}
                            fallback={
                                <EmptyState
                                    icon="icon-[ic--round-photo-library]"
                                    title="Nothing selected"
                                    detail="Choose a photo or video to see its details here."
                                />
                            }
                        >
                            {/* another category starts over, with nothing typed in the last one */}
                            <Show when={props.activeCategory?.id} keyed>
                                {categoryId => (
                                    <For each={categoryCards()}>
                                        {card => (
                                            <Show when={isOpen(card.id)}>
                                                <InspectorCard
                                                    title={card.title}
                                                    icon={card.icon}
                                                    fullHeight
                                                >
                                                    <QueryBoundary
                                                        errorTitle={`Could not load ${card.title}`}
                                                    >
                                                        <Dynamic
                                                            component={card.component}
                                                            categoryId={categoryId}
                                                        />
                                                    </QueryBoundary>
                                                </InspectorCard>
                                            </Show>
                                        )}
                                    </For>
                                )}
                            </Show>
                        </Show>
                    }
                >
                    <For each={cards()}>
                        {card => (
                            <Show when={isOpen(card.id)}>
                                <InspectorCard title={card.title} icon={card.icon}>
                                    {/*
                                        Each card's own boundary: a card waiting
                                        on its data, or on its code, is that one
                                        card briefly empty rather than anything
                                        around it, and a card that fails says so
                                        in its own place. Once shown, a refetch
                                        keeps the card on screen.

                                        The photo is read here, tracked, before
                                        the card is made. Opened while the list
                                        behind the photo is being asked again,
                                        that read waits in this card's boundary;
                                        made first, the card would build its
                                        queries from the photo's id outside any
                                        tracking, which Solid refuses outright.
                                    */}
                                    <QueryBoundary errorTitle={`Could not load ${card.title}`}>
                                        <Show when={props.activeMedia}>
                                            {media => (
                                                <Dynamic
                                                    component={card.component}
                                                    activeCategory={props.activeCategory}
                                                    activeMedia={media()}
                                                    mediaElement={props.mediaElement}
                                                    requestMoveNext={
                                                        props.requestMoveNext ?? (() => undefined)
                                                    }
                                                />
                                            )}
                                        </Show>
                                    </QueryBoundary>
                                </InspectorCard>
                            </Show>
                        )}
                    </For>
                </Show>
            </SidePanel>

            <InspectorRail>
                <InspectorRailButton
                    name="Inspector"
                    tooltip="Show / Hide the Inspector"
                    icon={
                        settings.inspectorOpen
                            ? "icon-[ic--round-chevron-right]"
                            : "icon-[ic--round-chevron-left]"
                    }
                    shortcutKeys={["i"]}
                    clickHandler={() => updateMedia({ inspectorOpen: !settings.inspectorOpen })}
                />

                {/*
                    Only where the panel sits beside the rail rather than over
                    it. Overlaid, these are behind the thing they control, so
                    they live in the panel's own header instead.
                */}
                <Show when={docked()}>
                    <ToolbarDivider />

                    {cardButtons()}
                </Show>
            </InspectorRail>
        </div>
    );
};

export default Inspector;
