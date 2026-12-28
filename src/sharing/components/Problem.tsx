import { Component, Show } from "solid-js";

import { explain } from "./_explain";

// why the last thing tried did not happen, or nothing
const Problem: Component<{ error: unknown }> = props => (
    <Show when={props.error}>
        <p role="alert" class="mt-2 text-sm text-error">
            {explain(props.error)}
        </p>
    </Show>
);

export default Problem;
