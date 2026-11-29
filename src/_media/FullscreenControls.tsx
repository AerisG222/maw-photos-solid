import { Component } from "solid-js";

import { Media } from "../_models/Media";
import FavoriteShortcut from "./toolbar/FavoriteShortcut";
import Icon from "../_components/icon/Icon";
import ShortcutWrapper from "../_components/shortcuts/ShortcutWrapper";
import Tooltip from "../_components/tooltip/Tooltip";

interface Props {
    activeMedia: Media | undefined;
    isFirst: boolean;
    isLast: boolean;
    movePrevious: () => void;
    moveNext: () => void;
    toggleSlideshow: () => void;
    onLeave: () => void;
}

/*
   What fullscreen keeps of the toolbar it takes away.

   The keys that make sense over a photograph belonged to the toolbar - the
   arrows to Prev and Next, `p` to the slideshow, `h` to favoriting - so when
   fullscreen removed the toolbar it removed the keys with it, and the only way
   to step through the photos was a swipe. The heart on the photograph kept
   showing `h` with nothing listening. They are bound again here, by the same
   wrapper, so they still keep out of a field being typed in and the arrows
   still do nothing at either end.

   The way out is bottom left, small, and away from the swipe that moves between
   photographs. Escape does the same, but a key nobody can see is not a way out
   on a touch screen.
*/
const FullscreenControls: Component<Props> = props => (
    <>
        <ShortcutWrapper
            name="Move Previous"
            shortcutKeys={["arrowleft"]}
            disabled={props.isFirst}
            clickHandler={() => props.movePrevious()}
        />

        <ShortcutWrapper
            name="Move Next"
            shortcutKeys={["arrowright"]}
            disabled={props.isLast}
            clickHandler={() => props.moveNext()}
        />

        <ShortcutWrapper
            name="Start / Stop Slideshow"
            shortcutKeys={["p"]}
            clickHandler={() => props.toggleSlideshow()}
        />

        <FavoriteShortcut activeMedia={props.activeMedia} />

        <Tooltip
            as="button"
            content="Leave fullscreen"
            shortcutKeys={["esc"]}
            placement="right"
            class="fixed bottom-4 left-4 z-50 flex items-center gap-1 rounded-field bg-base-300/70 px-3 py-2 text-base-content opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 focus-visible:opacity-100"
            onClick={() => props.onLeave()}
            aria-label="Leave fullscreen"
        >
            <Icon classes="icon-[ic--round-fullscreen-exit] text-lg" />
        </Tooltip>
    </>
);

export default FullscreenControls;
