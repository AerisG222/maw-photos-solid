import { Component, createSignal } from "solid-js";

interface Props {
    label: string;
    value: string;
}

// something to send to somebody, such as a link. Where copying is refused it can be selected
const CopyField: Component<Props> = props => {
    // what was copied, so another value starts over
    const [copied, setCopied] = createSignal<string>();

    const copy = (text: string) => {
        navigator.clipboard.writeText(text).then(
            () => setCopied(text),
            () => undefined
        );
    };

    return (
        <div class="flex gap-2">
            <input
                type="text"
                readonly
                class="input input-sm grow"
                aria-label={props.label}
                value={props.value}
                onFocus={evt => evt.currentTarget.select()}
            />
            <button type="button" class="btn btn-sm btn-outline" onClick={() => copy(props.value)}>
                {copied() === props.value ? "Copied" : "Copy"}
            </button>
        </div>
    );
};

export default CopyField;
