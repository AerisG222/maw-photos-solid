import { Component, createUniqueId } from "solid-js";

import EffectsResetButton from "./EffectsResetButton";

interface Props {
    name: string;
    value: number;
    // what follows the number - a percent sign, degrees
    unit?: string;
    max: number;
    step?: number;
    // what the reset beside the name goes back to
    defaultValue: number;
    onChange: (value: number) => void;
}

// one adjustment: its name and value, a way back to the default, and the slider
const EffectSlider: Component<Props> = props => {
    const id = createUniqueId();

    return (
        <>
            <div>
                <label for={id}>{props.name}</label> ({props.value}
                {props.unit})
                <EffectsResetButton
                    name={props.name}
                    enabled={props.defaultValue !== props.value}
                    handleClick={() => props.onChange(props.defaultValue)}
                />
            </div>
            <div>
                <input
                    id={id}
                    type="range"
                    class="range range-sm"
                    min="0"
                    max={props.max}
                    step={props.step ?? 1}
                    value={props.value}
                    onInput={evt => props.onChange(evt.currentTarget.valueAsNumber)}
                />
            </div>
        </>
    );
};

export default EffectSlider;
