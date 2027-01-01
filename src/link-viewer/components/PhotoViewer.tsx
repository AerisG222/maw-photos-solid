import { Component, Show, createEffect } from "solid-js";
import { Dialog } from "@kobalte/core/dialog";

import { SWIPE_DIRECTION, SWIPE_LEFT, SWIPE_RIGHT, swipe } from "../../_directives/Swipe";
import { SharedMedia } from "../../_models/SharedCategory";
import PreparingNote from "../../_media/PreparingNote";
import { canPlay } from "../../_models/utils/PreparationUtils";
import { getFullUrl } from "../_files";

interface Props {
    media: SharedMedia;
    label: string;
    previous: SharedMedia | undefined;
    next: SharedMedia | undefined;
    onMove: (to: SharedMedia) => void;
    onClose: () => void;
}

const BUTTON = "btn btn-circle btn-ghost absolute z-10 bg-black/40 text-white";

const urlOf = (media: SharedMedia) =>
    getFullUrl(media, window.innerWidth * window.devicePixelRatio);

// one photo over the whole window
const PhotoViewer: Component<Props> = props => {
    const move = (to: SharedMedia | undefined) => {
        if (to) {
            props.onMove(to);
        }
    };

    const onSwipe = (direction: SWIPE_DIRECTION) => {
        if (direction === SWIPE_LEFT) {
            move(props.previous);
        } else if (direction === SWIPE_RIGHT) {
            move(props.next);
        }
    };

    const onKeyDown = (evt: KeyboardEvent) => {
        // in a video these move through it
        if (evt.target instanceof HTMLVideoElement) {
            return;
        }

        if (evt.key === "ArrowLeft") {
            move(props.previous);
        } else if (evt.key === "ArrowRight") {
            move(props.next);
        }
    };

    // on its way before it is asked for
    createEffect(
        () => (props.next?.type === "photo" ? urlOf(props.next) : undefined),
        url => {
            if (url) {
                new Image().src = url;
            }
        }
    );

    return (
        <Dialog
            open
            onOpenChange={open => {
                if (!open) {
                    props.onClose();
                }
            }}
        >
            <Dialog.Portal>
                {/* the role is given for the reason Dialog.tsx has */}
                <Dialog.Content
                    role="dialog"
                    class="fixed inset-0 z-50 bg-black outline-none"
                    onKeyDown={onKeyDown}
                >
                    <Dialog.Title class="sr-only">{props.label}</Dialog.Title>

                    <div
                        ref={swipe(onSwipe)}
                        class="flex h-full w-full items-center justify-center"
                    >
                        <Show
                            when={canPlay(props.media)}
                            fallback={
                                <img
                                    src={urlOf(props.media)}
                                    alt={props.label}
                                    class="max-h-full max-w-full object-contain"
                                />
                            }
                        >
                            <video
                                src={urlOf(props.media)}
                                controls
                                class="max-h-full max-w-full"
                            />
                        </Show>
                    </div>

                    <div class="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-16">
                        <PreparingNote
                            media={props.media}
                            class="rounded-box bg-black/60 px-3 py-1 text-white"
                        />
                    </div>

                    <Dialog.CloseButton class={`${BUTTON} top-3 right-3`} aria-label="Close">
                        <span class="icon-md icon-[ic--round-close]" aria-hidden="true" />
                    </Dialog.CloseButton>
                    <Show when={props.previous}>
                        <button
                            type="button"
                            class={`${BUTTON} top-1/2 left-3`}
                            aria-label="Previous"
                            onClick={() => move(props.previous)}
                        >
                            <span
                                class="icon-md icon-[ic--round-chevron-left]"
                                aria-hidden="true"
                            />
                        </button>
                    </Show>
                    <Show when={props.next}>
                        <button
                            type="button"
                            class={`${BUTTON} top-1/2 right-3`}
                            aria-label="Next"
                            onClick={() => move(props.next)}
                        >
                            <span
                                class="icon-md icon-[ic--round-chevron-right]"
                                aria-hidden="true"
                            />
                        </button>
                    </Show>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog>
    );
};

export default PhotoViewer;
