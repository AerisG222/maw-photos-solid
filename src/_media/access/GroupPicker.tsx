import { Component, For } from "solid-js";

import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";

import Checkbox from "../../_components/input/Checkbox";

interface Props {
    groups: Group[];
    selected: Uuid[];
    onChange: (selected: Uuid[]) => void;
}

// one box per group, since a restriction is a set of them rather than a level
const GroupPicker: Component<Props> = props => {
    const toggle = (id: Uuid, isSelected: boolean) =>
        props.onChange(
            isSelected
                ? props.groups.map(g => g.id).filter(g => g === id || props.selected.includes(g))
                : props.selected.filter(g => g !== id)
        );

    return (
        <For each={props.groups}>
            {group => (
                <Checkbox
                    title={group.name}
                    name={`group-${group.id}`}
                    isSelected={props.selected.includes(group.id)}
                    onChange={isSelected => toggle(group.id, isSelected)}
                />
            )}
        </For>
    );
};

export default GroupPicker;
