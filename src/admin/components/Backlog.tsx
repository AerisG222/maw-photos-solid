import { Component, Show } from "solid-js";

import { formatCount } from "../../stats/_funcs";

import Figures, { Figure } from "./Figures";
import Section from "../../_components/layout/Section";

interface Props {
    title: string;
    // what is counted - "locations"
    unit: string;
    waiting: number;
    // how many there are in all, where that is known, for the bar
    total?: number;
    figures?: Figure[];
}

// one background job: what it still has to do, and how far through it is
const Backlog: Component<Props> = props => (
    <Section title={props.title}>
        <p class="my-1">
            <Show when={props.waiting > 0} fallback={<span class="text-success">All done</span>}>
                <span class="text-2xl text-secondary tabular-nums">
                    {formatCount(props.waiting)}
                </span>{" "}
                {props.unit} waiting
            </Show>
        </p>

        <Show when={props.total}>
            {total => (
                <progress
                    class="progress progress-secondary w-full"
                    aria-label={`${props.title} done`}
                    value={total() - props.waiting}
                    max={total()}
                />
            )}
        </Show>

        <Show when={props.figures}>{figures => <Figures figures={figures()} />}</Show>
    </Section>
);

export default Backlog;
