import { Component } from "solid-js";

// as the API has it
const MAX_LABEL_LENGTH = 100;

export interface LinkDraft {
    label: string;
    // as a datetime-local input has it, and empty for no end
    ends: string;
}

interface Props {
    value: LinkDraft;
    onChange: (value: LinkDraft) => void;
}

const LinkFields: Component<Props> = props => (
    <div class="my-2 flex flex-wrap gap-3">
        <label class="min-w-48 grow text-sm">
            Who it is for
            <input
                type="text"
                class="input input-sm w-full"
                maxlength={MAX_LABEL_LENGTH}
                placeholder="optional, visitors do not see it"
                value={props.value.label}
                onInput={evt => props.onChange({ ...props.value, label: evt.currentTarget.value })}
            />
        </label>
        <label class="text-sm">
            Stops working
            <input
                type="datetime-local"
                class="input input-sm w-full"
                value={props.value.ends}
                onInput={evt => props.onChange({ ...props.value, ends: evt.currentTarget.value })}
            />
        </label>
    </div>
);

export default LinkFields;
