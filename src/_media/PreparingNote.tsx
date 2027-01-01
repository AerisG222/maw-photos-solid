import { Component, Show } from "solid-js";

import { Prepared, isReady } from "../_models/utils/PreparationUtils";

// why what is shown is small, or does not play. nothing once it is as it should be
const PreparingNote: Component<{ media: Prepared; class?: string }> = props => (
    <Show when={!isReady(props.media)}>
        <p class={["text-center text-sm", props.class]} role="status">
            {props.media.type === "video"
                ? "This video is still being prepared, and can not be played yet"
                : "Larger sizes of this photo are still being prepared"}
        </p>
    </Show>
);

export default PreparingNote;
