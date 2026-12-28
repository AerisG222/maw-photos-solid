import { Component, For, Show, useContext } from "solid-js";

import { CategoryMarksContext } from "../../_contexts/CategoryMarksContext";
import { CategoryMark } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";

const TONES: Record<CategoryMark["tone"], string> = {
    own: "badge-primary",
    attention: "badge-secondary",
    quiet: "badge-neutral"
};

// whose a category is and what waits in it, for whoever that concerns. Nothing on any other
const CategoryMarks: Component<{ categoryId: Uuid; class?: string }> = props => {
    const context = useContext(CategoryMarksContext);
    const marks = () => context.marksOf(props.categoryId);

    return (
        <Show when={marks().length > 0}>
            <span class={["flex gap-1", props.class]}>
                <For each={marks()} keyed={m => m.text}>
                    {mark => (
                        <span class={["badge badge-sm whitespace-nowrap", TONES[mark().tone]]}>
                            {mark().text}
                        </span>
                    )}
                </For>
            </span>
        </Show>
    );
};

export default CategoryMarks;
