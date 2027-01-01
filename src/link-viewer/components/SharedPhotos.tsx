import { Component, For, Show, createSignal, onSettled } from "solid-js";

import { SharedMedia } from "../../_models/SharedCategory";
import { Uuid } from "../../_models/Uuid";
import { getThumbnailUrl } from "../_files";

import PhotoViewer from "./PhotoViewer";

interface Props {
    media: SharedMedia[];
}

// every photo, and the one being looked at over them
const SharedPhotos: Component<Props> = props => {
    const [openId, setOpenId] = createSignal<Uuid>();

    // found again each time, as photos can come and go while somebody looks
    const position = () => props.media.findIndex(m => m.id === openId());

    const label = (media: SharedMedia, index: number) =>
        `${media.type === "video" ? "Video" : "Photo"} ${index + 1} of ${props.media.length}`;

    // an entry in the history, so that going back on a phone closes the photo and not the page
    const open = (id: Uuid) => {
        window.history.pushState({ photo: true }, "");
        setOpenId(() => id);
    };

    const close = () => window.history.back();
    const onPopState = () => setOpenId(undefined);

    onSettled(() => {
        window.addEventListener("popstate", onPopState);

        return () => window.removeEventListener("popstate", onPopState);
    });

    return (
        <>
            <ul
                aria-label="Photos and videos"
                class="mx-auto grid max-w-screen-2xl grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2"
            >
                <For each={props.media} keyed={m => m.id}>
                    {(media, index) => (
                        <li>
                            <button
                                type="button"
                                class="relative block aspect-4/3 w-full cursor-pointer overflow-hidden rounded-sm bg-base-200"
                                aria-label={label(media(), index())}
                                onClick={() => open(media().id)}
                            >
                                <img
                                    src={getThumbnailUrl(media())}
                                    alt=""
                                    loading="lazy"
                                    class="h-full w-full object-cover"
                                />
                                <Show when={media().type === "video"}>
                                    <span
                                        class="icon-md absolute inset-0 m-auto text-white drop-shadow icon-[ic--round-play-circle]"
                                        aria-hidden="true"
                                    />
                                </Show>
                            </button>
                        </li>
                    )}
                </For>
            </ul>

            <Show when={props.media[position()]}>
                {media => (
                    <PhotoViewer
                        media={media()}
                        label={label(media(), position())}
                        previous={props.media[position() - 1]}
                        next={props.media[position() + 1]}
                        onMove={to => setOpenId(() => to.id)}
                        onClose={close}
                    />
                )}
            </Show>
        </>
    );
};

export default SharedPhotos;
