import { Component, Show } from "solid-js";
import { useMutation } from "@tanstack/solid-query";

import { buildOriginalUrl } from "../../_contexts/api/_shared";
import { useDownloadFile } from "../../_contexts/api/categories";
import { OriginalFile } from "../../_models/Submission";

// the file as somebody sent it, under the name it had
const DownloadOriginal: Component<{ original: OriginalFile }> = props => {
    const download = useDownloadFile();
    const downloading = useMutation(() => ({
        mutationFn: (original: OriginalFile) =>
            download(buildOriginalUrl(original.uploadId), original.fileName)
    }));

    return (
        <>
            <button
                type="button"
                class="btn btn-xs btn-outline shrink-0"
                title={props.original.fileName}
                disabled={downloading.isPending}
                onClick={() => {
                    // that it failed is said below
                    downloading.mutate(props.original).catch(() => undefined);
                }}
            >
                <span class="icon-[ic--round-download] size-4" aria-hidden="true" />
                {downloading.isPending ? "Downloading" : "Original"}
            </button>
            <Show when={downloading.isError}>
                <span role="alert" class="text-sm text-error">
                    It could not be downloaded.
                </span>
            </Show>
        </>
    );
};

export default DownloadOriginal;
