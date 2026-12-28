import { Component, Show, createSignal } from "solid-js";

import PhotoPicker from "../../_media/PhotoPicker";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useAddToCategory, useUnfiledMedia } from "../../_contexts/api/sharing";
import { plural } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import Dialog from "../../_components/overlay/Dialog";
import { explain } from "../../sharing/components/_explain";

interface Props {
    categoryId: Uuid;
    // somebody else decides whether they go in
    needsApproval: boolean;
    onClose: () => void;
}

/*
   Putting photos of the reader's that are in no category into one. Opened only where there are
   some, so there is nothing here for having none.
*/
const AddPhotosDialog: Component<Props> = props => {
    const unfiled = useUnfiledMedia();
    const add = useAddToCategory();
    const [selected, setSelected] = createSignal<ReadonlySet<string>>(new Set());

    const toggle = (id: string) =>
        setSelected(current => {
            const next = new Set(current);

            if (!next.delete(id)) {
                next.add(id);
            }

            return next;
        });

    const submit = () =>
        afterSuccess(
            add.mutate({ id: props.categoryId, mediaIds: [...selected()] as Uuid[] }),
            props.onClose
        );

    return (
        <Dialog
            open
            wide
            title="Add Photos"
            error={add.error ? explain(add.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={selected().size === 0 || add.isPending}
                    onClick={submit}
                >
                    {selected().size === 0 ? "Add" : `Add ${plural(selected().size, "photo")}`}
                </button>
            }
        >
            <p class="my-2 text-sm text-muted">
                {props.needsApproval
                    ? "Nobody but you sees them here until the owner of this category approves them. After that, everybody it is shared with does, and so does anybody it is shared with later."
                    : "Everybody this category is shared with will see them, and so will anybody it is shared with later."}
            </p>
            <Show when={unfiled.data}>
                {photos => (
                    <PhotoPicker
                        label="Your photos in no category"
                        photos={photos()}
                        selected={selected()}
                        disabled={add.isPending}
                        onToggle={toggle}
                    />
                )}
            </Show>
        </Dialog>
    );
};

export default AddPhotosDialog;
