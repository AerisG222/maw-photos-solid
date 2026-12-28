import { Component, For, Show } from "solid-js";

import { getMediaTeaserUrl } from "../_models/utils/MediaUtils";
import { getThumbnailSize, ThumbnailSizeSmall } from "../_models/ThumbnailSize";
import { Media } from "../_models/Media";
import { Uuid } from "../_models/Uuid";

import Icon from "../_components/icon/Icon";

interface Props {
    items: Media[];
    // shown as the choice in effect
    chosenId: Uuid | null | undefined;
    disabled: boolean;
    // what choosing one does
    title: (media: Media) => string;
    onChoose: (media: Media) => void;
}

/*
   Photographs of which one is chosen, by clicking it.

   Shared by a category's teaser and both ways of finding a place's cover - the
   place's whole feed, and the media of a single category taken there - so the
   tile, the selected marker and the click that chooses are defined once.
*/
const CandidateGrid: Component<Props> = props => {
    const size = () => getThumbnailSize(ThumbnailSizeSmall);

    return (
        <div class="listing-flow">
            <For each={props.items}>
                {item => (
                    <button
                        class={[
                            "relative border-1 rounded-sm overflow-hidden cursor-pointer hover:border-primary disabled:cursor-wait",
                            {
                                "border-primary": item.id === props.chosenId,
                                "border-transparent": item.id !== props.chosenId
                            }
                        ]}
                        style={{
                            width: `${size().width}px`,
                            height: `${size().height}px`
                        }}
                        disabled={props.disabled}
                        aria-pressed={item.id === props.chosenId ? "true" : "false"}
                        title={props.title(item)}
                        onClick={() => props.onChoose(item)}
                    >
                        <img
                            src={getMediaTeaserUrl(item)}
                            /* one of a grid of candidates; the control around it says so */
                            alt=""
                            class="block w-full h-full object-cover"
                            loading="lazy"
                        />

                        <Show when={item.id === props.chosenId}>
                            <span
                                class="absolute top-0 right-0 m-0.5 flex items-center justify-center
                                    w-5 h-5 rounded-full bg-primary text-primary-content"
                            >
                                <Icon classes="icon-[ic--round-check] text-sm" />
                            </span>
                        </Show>
                    </button>
                )}
            </For>
        </div>
    );
};

export default CandidateGrid;
