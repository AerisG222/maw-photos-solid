import { Component, Show } from "solid-js";

interface Props {
    // the effect it resets, for a reader who cannot see which it is beside
    name: string;
    enabled: boolean;
    handleClick: () => void;
}

const EffectsResetButton: Component<Props> = props => {
    return (
        <Show when={props.enabled}>
            <button
                type="button"
                aria-label={`Reset ${props.name}`}
                class="ml-2 cursor-pointer icon-[ic--round-remove-circle]"
                onClick={() => props.handleClick()}
            />
        </Show>
    );
};

export default EffectsResetButton;
