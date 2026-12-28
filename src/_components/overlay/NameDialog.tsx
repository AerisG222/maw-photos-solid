import { ParentComponent, createSignal, untrack } from "solid-js";

import { describeRefusal } from "../../_contexts/api/ApiError";

import { isEnterToSubmit } from "../input/_enterToSubmit";
import Dialog from "./Dialog";

const MAX_NAME_LENGTH = 100;

interface Props {
    title: string;
    // the name it has now
    name?: string | undefined;
    isPending: boolean;
    error: Error | null;
    onSave: (name: string) => void;
    onClose: () => void;
}

// naming a group, or renaming one. What else there is to say about it goes underneath
const NameDialog: ParentComponent<Props> = props => {
    const [name, setName] = createSignal(untrack(() => props.name ?? ""));

    const canSave = () => !props.isPending && name().trim() !== "" && name().trim() !== props.name;

    const submit = () => {
        if (canSave()) {
            props.onSave(name().trim());
        }
    };

    return (
        <Dialog
            open
            title={props.title}
            error={props.error ? describeRefusal(props.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!canSave()}
                    onClick={submit}
                >
                    Save
                </button>
            }
        >
            <input
                type="text"
                class="input input-sm my-3 w-full"
                aria-label="Name"
                maxlength={MAX_NAME_LENGTH}
                value={name()}
                onInput={evt => setName(evt.currentTarget.value)}
                onKeyDown={evt => {
                    if (isEnterToSubmit(evt)) {
                        submit();
                    }
                }}
            />
            {props.children}
        </Dialog>
    );
};

export default NameDialog;
