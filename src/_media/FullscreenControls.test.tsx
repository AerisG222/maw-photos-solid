import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { ShortcutProvider } from "../_contexts/ShortcutContext";
import { ApiProvider } from "../_testing/api";
import { Media } from "../_models/Media";

import FullscreenControls from "./FullscreenControls";

afterEach(() => {
    cleanup();
});

const press = (key: string) => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true }));
};

const mount = (ends: { isFirst?: boolean; isLast?: boolean } = {}) => {
    const moves = {
        movePrevious: vi.fn(),
        moveNext: vi.fn(),
        toggleSlideshow: vi.fn(),
        onLeave: vi.fn()
    };

    render(() => (
        <ApiProvider>
            <ShortcutProvider>
                <FullscreenControls
                    activeMedia={{ id: "a", isFavorite: false } as unknown as Media}
                    isFirst={ends.isFirst ?? false}
                    isLast={ends.isLast ?? false}
                    isPlaying={false}
                    {...moves}
                />
            </ShortcutProvider>
        </ApiProvider>
    ));

    return moves;
};

// fullscreen takes the toolbar away, and the arrow keys used to go with it
test("the arrow keys still step between photos", () => {
    const { movePrevious, moveNext } = mount();

    press("ArrowRight");
    press("ArrowLeft");

    expect(moveNext).toHaveBeenCalledOnce();
    expect(movePrevious).toHaveBeenCalledOnce();
});

test("neither key goes past its end", () => {
    const { movePrevious, moveNext } = mount({ isFirst: true, isLast: true });

    press("ArrowRight");
    press("ArrowLeft");

    expect(moveNext).not.toHaveBeenCalled();
    expect(movePrevious).not.toHaveBeenCalled();
});

test("p starts and stops the slideshow", () => {
    const { toggleSlideshow } = mount();

    press("p");

    expect(toggleSlideshow).toHaveBeenCalledOnce();
});

test("the slideshow has a button of its own", () => {
    const { toggleSlideshow } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Start slideshow" }));

    expect(toggleSlideshow).toHaveBeenCalledOnce();
});

test("the button leaves fullscreen", () => {
    const { onLeave } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Leave fullscreen" }));

    expect(onLeave).toHaveBeenCalledOnce();
});
