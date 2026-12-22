import { Component, For } from "solid-js";

export interface Figure {
    label: string;
    value: string;
    // what the label leaves out
    note?: string;
}

// named numbers, one to a line
const Figures: Component<{ figures: Figure[] }> = props => (
    <dl class="flex flex-col text-sm">
        <For each={props.figures} keyed={f => f.label}>
            {figure => (
                <div class="flex justify-between gap-4 border-b border-base-300 py-1 last:border-b-0">
                    <dt title={figure().note}>{figure().label}</dt>
                    <dd class="shrink-0 tabular-nums">{figure().value}</dd>
                </div>
            )}
        </For>
    </dl>
);

export default Figures;
