import { Component, For, Show } from "solid-js";

import { MediaFile } from "../_models/MediaFile";
import { ThumbnailSizeSmall, getThumbnailSize } from "../_models/ThumbnailSize";
import { getMediaTeaserUrl } from "../_models/utils/MediaUtils";

// as much of a photo as a thumbnail of it takes
export interface PickablePhoto {
    id: string;
    slug: string;
    type: string;
    files: MediaFile[];
}

interface Props {
    label: string;
    photos: PickablePhoto[];
    // left out, with onToggle, to only show them
    selected?: ReadonlySet<string>;
    disabled?: boolean;
    onToggle?: (id: string) => void;
    // for a closer look at one; left out where there is none
    onOpen?: (id: string) => void;
}

// photos to choose some of, each a checkbox around its thumbnail
const PhotoPicker: Component<Props> = props => {
    const size = () => getThumbnailSize(ThumbnailSizeSmall);
    const isSelected = (id: string) => !!props.selected?.has(id);

    return (
        <ul class="listing-flow justify-start" aria-label={props.label}>
            <For each={props.photos} keyed={p => p.id}>
                {photo => (
                    <li class="relative">
                        <label
                            class={[
                                "block overflow-hidden rounded-sm border-2",
                                {
                                    "cursor-pointer": !!props.onToggle,
                                    "border-primary": isSelected(photo().id),
                                    "border-transparent": !isSelected(photo().id),
                                    "opacity-60": !!props.onToggle && !isSelected(photo().id)
                                }
                            ]}
                            style={{ width: `${size().width}px`, height: `${size().height}px` }}
                        >
                            <img
                                src={getMediaTeaserUrl(photo())}
                                // the checkbox names it, where there is one
                                alt={props.onToggle ? "" : photo().slug}
                                class="block h-full w-full object-cover"
                                loading="lazy"
                            />
                            <Show when={props.onToggle}>
                                <input
                                    type="checkbox"
                                    class={[
                                        "checkbox checkbox-primary checkbox-sm absolute top-1 left-1",
                                        // over the photo; checked, it has a color of its own
                                        { "bg-base-100": !isSelected(photo().id) }
                                    ]}
                                    aria-label={photo().slug}
                                    checked={isSelected(photo().id)}
                                    disabled={props.disabled}
                                    onChange={() => props.onToggle?.(photo().id)}
                                />
                            </Show>
                        </label>
                        <Show when={props.onOpen}>
                            <button
                                type="button"
                                class="btn btn-xs btn-circle absolute right-1 bottom-1 opacity-80"
                                aria-label={`Look closer at ${photo().slug}`}
                                onClick={() => props.onOpen?.(photo().id)}
                            >
                                <span class="icon-[ic--round-zoom-in]" />
                            </button>
                        </Show>
                    </li>
                )}
            </For>
        </ul>
    );
};

export default PhotoPicker;
