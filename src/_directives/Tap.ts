import { onCleanup } from "solid-js";

import { Position, touchPosition } from "./_position";

// a ref factory: `ref={tap(handler)}` - see swipe for why the cleanup is registered here
export const tap = (onTap: () => void) => {
    const THRESHOLD = 5;
    let el: HTMLElement | undefined;
    let start: Position | undefined;

    const onTouchStart = (evt: TouchEvent) => (start = touchPosition(evt));

    const onTouchEnd = (evt: TouchEvent) => checkTouch(touchPosition(evt));

    const checkTouch = (end: Position | undefined) => {
        if (!start || !end) {
            return;
        }

        const horizontalDifference = Math.abs(end.x - start.x);
        const verticalDifference = Math.abs(end.y - start.y);

        if (horizontalDifference <= THRESHOLD && verticalDifference <= THRESHOLD) {
            onTap();
        }
    };

    onCleanup(() => {
        el?.removeEventListener("touchstart", onTouchStart);
        el?.removeEventListener("touchend", onTouchEnd);
    });

    return (target: HTMLElement) => {
        el = target;

        el.addEventListener("touchstart", onTouchStart);
        el.addEventListener("touchend", onTouchEnd);
    };
};
