import { Component } from "solid-js";

import { CategoryDraft } from "../../_contexts/api/sharing";

// as the API has it
const MAX_NAME_LENGTH = 200;

interface Props {
    value: CategoryDraft;
    onChange: (value: CategoryDraft) => void;
}

export const isComplete = (draft: CategoryDraft) =>
    draft.name.trim() !== "" && draft.effectiveDate !== "";

const CategoryFields: Component<Props> = props => (
    <div class="my-2 grid gap-3 sm:grid-cols-[1fr_auto]">
        <label class="text-sm">
            Name
            <input
                type="text"
                class="input input-sm w-full"
                maxlength={MAX_NAME_LENGTH}
                value={props.value.name}
                onInput={evt => props.onChange({ ...props.value, name: evt.currentTarget.value })}
            />
        </label>
        <label class="text-sm">
            Date
            {/* the browser gives nothing at all until it is a real date */}
            <input
                type="date"
                class="input input-sm w-full"
                value={props.value.effectiveDate}
                onInput={evt =>
                    props.onChange({ ...props.value, effectiveDate: evt.currentTarget.value })
                }
            />
        </label>
    </div>
);

export default CategoryFields;
