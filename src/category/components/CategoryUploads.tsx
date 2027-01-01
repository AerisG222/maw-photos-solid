import { Component, For, Show, createEffect, createSignal } from "solid-js";

import { useDiscardUploads, useShowNewMedia } from "../../_contexts/api/uploads";
import { plural } from "../../_models/Sharing";
import { Upload } from "../../_models/Upload";
import { Uuid } from "../../_models/Uuid";
import UploadButton from "../../_uploads/UploadButton";
import { useCategoryUploads } from "../hooks/useCategoryUploads";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import { explain } from "../../sharing/components/_explain";

const describeProcessing = ({ processing }: Upload) => {
    switch (processing) {
        case "claimed":
            return "Being prepared";
        case "failed":
            return "It could not be prepared. An admin can have it tried again";
        default:
            return "Waiting to be prepared";
    }
};

const describe = (upload: Upload) => {
    switch (upload.status) {
        case "uploading":
            return `${Math.floor((100 * upload.receivedBytes) / upload.fileSize)}% arrived. Choose it again to carry on`;
        case "checking":
            return "Being checked";
        case "received":
            return describeProcessing(upload);
        case "duplicate":
            return "You had this here already";
        case "refused":
            return upload.reason === "unreadable"
                ? "This is no photo or video that can be shown"
                : "It did not arrive whole";
    }
};

/*
   Sending files to a category, and what the reader sent that is not in it yet. That being sent
   right now is in the panel instead, which is on every page.
*/
const CategoryUploads: Component<{ categoryId: Uuid }> = props => {
    const { mayUpload, uploads } = useCategoryUploads(() => props.categoryId);
    const discard = useDiscardUploads();
    const showNew = useShowNewMedia();
    const [discarding, setDiscarding] = createSignal<Upload>();

    // one that is no longer listed has become a photo or video, if it was not discarded
    createEffect(
        () => ({ id: props.categoryId, listed: uploads().map(u => u.id) }),
        (now, before) => {
            if (before?.id === now.id && before.listed.some(id => !now.listed.includes(id))) {
                showNew(now.id);
            }
        }
    );

    return (
        <Show when={mayUpload()}>
            <div class="mb-4 flex flex-col gap-2 px-4">
                <div>
                    <UploadButton categoryId={props.categoryId} />
                </div>

                <Show when={uploads().length > 0}>
                    <details class="rounded-sm border-1 border-dashed border-base-content/30 p-2 text-sm">
                        <summary class="cursor-pointer">
                            {plural(uploads().length, "file")} you uploaded{" "}
                            {uploads().length === 1 ? "is" : "are"} not shown here yet
                        </summary>
                        <ul class="mt-2 max-h-80 overflow-y-auto">
                            <For each={uploads()}>
                                {upload => (
                                    <li class="flex items-center justify-between gap-2 py-1">
                                        <span class="min-w-0">
                                            <span class="block truncate">{upload.fileName}</span>
                                            <span class="text-muted">{describe(upload)}</span>
                                        </span>
                                        <button
                                            type="button"
                                            class="btn btn-xs"
                                            aria-label={`Discard ${upload.fileName}`}
                                            disabled={discard.isPending}
                                            onClick={() => setDiscarding(upload)}
                                        >
                                            Discard
                                        </button>
                                    </li>
                                )}
                            </For>
                        </ul>
                        <Show when={discard.error}>
                            <p class="text-error" role="alert">
                                {explain(discard.error)}
                            </p>
                        </Show>
                    </details>
                </Show>
            </div>

            <Show when={discarding()}>
                {upload => (
                    <ConfirmDialog
                        open
                        title="Discard This File?"
                        confirmLabel="Discard"
                        destructive
                        onConfirm={() => {
                            const { id } = upload();

                            setDiscarding(undefined);
                            discard.mutate([id]).catch(() => undefined);
                        }}
                        onCancel={() => setDiscarding(undefined)}
                    >
                        <p class="my-2">
                            What arrived of {upload().fileName} is deleted from the site. The one on
                            your device stays.
                        </p>
                    </ConfirmDialog>
                )}
            </Show>
        </Show>
    );
};

export default CategoryUploads;
