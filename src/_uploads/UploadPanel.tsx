import { Component, For, Show, createMemo } from "solid-js";

import { plural } from "../_models/Sharing";
import { formatStorage } from "../stats/_funcs";
import { QueuedFile, clear, isSending, queued, retry, stop } from "./_queue";

// all of it once it is there: a copy sends nothing
const sentOf = (file: QueuedFile) =>
    file.state === "done" || file.state === "duplicate" || file.state === "checking"
        ? file.size
        : file.sentBytes;

const total = (files: readonly QueuedFile[], of: (file: QueuedFile) => number) =>
    files.reduce((sum, file) => sum + of(file), 0);

const percent = (sent: number, size: number) => Math.floor((100 * sent) / Math.max(size, 1));

/*
   How far the files being sent are, on every page, as they go on while the reader looks at
   something else. Only what is being sent and what went wrong is listed: there can be thousands.
*/
const UploadPanel: Component = () => {
    const files = createMemo(() => queued().filter(f => f.state !== "failed"));
    const failed = createMemo(() => queued().filter(f => f.state === "failed"));
    const sending = createMemo(() => queued().filter(f => f.state === "sending"));
    const count = (state: QueuedFile["state"]) => files().filter(f => f.state === state).length;

    const arrived = () => files().length - count("waiting") - count("sending");
    const size = () => total(files(), f => f.size);
    const sent = () => total(files(), sentOf);

    const title = () => {
        if (!isSending()) {
            return failed().length > 0 ? "Some files were not uploaded" : "Uploaded";
        }

        return arrived() === files().length
            ? "Checking what arrived"
            : `Uploading ${(arrived() + 1).toLocaleString()} of ${files().length.toLocaleString()}`;
    };

    return (
        <Show when={queued().length > 0}>
            <section
                aria-label="Uploads"
                class="fixed right-2 bottom-16 z-40 w-80 max-w-[calc(100vw-1rem)] rounded-box bg-base-100 p-3 text-sm elev-overlay md:right-4 md:bottom-4"
            >
                <div class="flex items-center justify-between gap-2">
                    <h2 class="font-bold" role="status">
                        {title()}
                    </h2>
                    <Show
                        when={isSending()}
                        fallback={
                            <button type="button" class="btn btn-ghost btn-xs" onClick={clear}>
                                Close
                            </button>
                        }
                    >
                        <Show when={arrived() < files().length}>
                            <button type="button" class="btn btn-ghost btn-xs" onClick={stop}>
                                Stop
                            </button>
                        </Show>
                    </Show>
                </div>

                <Show when={files().length > 0}>
                    <progress
                        class="progress progress-primary my-1 w-full"
                        aria-label="All files"
                        value={sent()}
                        max={size()}
                    />
                    <p class="text-muted">
                        {isSending()
                            ? `${formatStorage(sent())} of ${formatStorage(size())}`
                            : `${plural(count("done"), "file")}, ${formatStorage(size())}`}
                    </p>
                </Show>

                <Show when={count("duplicate") > 0}>
                    <p class="text-muted">
                        {plural(count("duplicate"), "file")} you had in this category already.
                    </p>
                </Show>

                <ul>
                    <For each={sending()} keyed={file => file.key}>
                        {file => (
                            <li class="mt-1 flex justify-between gap-2">
                                <span class="truncate">{file().name}</span>
                                <span class="tabular-nums">
                                    {percent(file().sentBytes, file().size)}%
                                </span>
                            </li>
                        )}
                    </For>
                </ul>

                <Show when={failed().length > 0}>
                    <ul class="mt-2 max-h-48 overflow-y-auto border-t border-base-content/30 pt-1">
                        <For each={failed()} keyed={file => file.key}>
                            {file => (
                                <li class="mt-1 flex items-start justify-between gap-2">
                                    <span class="min-w-0">
                                        <span class="block truncate">{file().name}</span>
                                        <span class="text-error">{file().problem}</span>
                                    </span>
                                    <button
                                        type="button"
                                        class="btn btn-xs"
                                        aria-label={`Try ${file().name} again`}
                                        onClick={() => retry(file().key)}
                                    >
                                        Try again
                                    </button>
                                </li>
                            )}
                        </For>
                    </ul>
                </Show>
            </section>
        </Show>
    );
};

export default UploadPanel;
