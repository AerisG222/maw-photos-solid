import { createRoot, createSignal } from "solid-js";
import { QueryClient } from "@tanstack/solid-query";

import { ApiError, describeRefusal } from "../_contexts/api/ApiError";
import { queryKeys } from "../_contexts/api/_queryKeys";
import { UploadApi } from "../_contexts/api/uploads";
import { UploadCandidate, UploadStatus } from "../_models/Upload";
import { Uuid } from "../_models/Uuid";
import { sendFile } from "./_send";

/*
   What is being sent, for the whole app: it goes on while the reader looks at something else,
   and stops only when the page is closed. What had arrived by then is kept, and choosing the
   same files again carries on from there.

   In a root of its own, as it belongs to no one component - like the notices.
*/

// two, so that a small file need not wait for the answer to the one before it
const AT_ONCE = 2;
const CHECK_EVERY_MS = 1500;

export type QueuedState = "waiting" | "sending" | "checking" | "done" | "duplicate" | "failed";

export interface QueuedFile {
    readonly key: number;
    readonly name: string;
    readonly size: number;
    readonly categoryId: Uuid;
    readonly sentBytes: number;
    readonly state: QueuedState;
    readonly uploadId: Uuid | null;
    readonly problem: string | undefined;
}

export interface FileToSend {
    file: File;
    candidate: UploadCandidate;
    // part of it was sent before
    resume: Uuid | null;
    // it is there, in another category, and only has to be added to this one
    copyOf: Uuid | null;
}

export interface QueueContext {
    api: UploadApi;
    queryClient: QueryClient;
    chunkBytes: number;
}

interface Entry {
    toSend: FileToSend;
    context: QueueContext;
    abort: AbortController;
}

const [queued, setQueued] = createRoot(() => createSignal<readonly QueuedFile[]>([]));

export { queued };

/*
   The list itself, which the signal only shows: a signal still answers with the old value until
   the frame ends, and two files finishing together would each write over the other.
*/
let files: readonly QueuedFile[] = [];
const entries = new Map<number, Entry>();
let lastKey = 0;
let checking = false;

const publish = (next: readonly QueuedFile[]) => {
    files = next;
    setQueued(() => next);
};

const change = (key: number, to: Partial<QueuedFile>) =>
    publish(files.map(f => (f.key === key ? { ...f, ...to } : f)));

const isUnfinished = (file: QueuedFile) =>
    file.state === "waiting" || file.state === "sending" || file.state === "checking";

export const isSending = () => queued().some(isUnfinished);

const describe = (error: unknown) => {
    if (error instanceof ApiError && error.status === 507) {
        return "There is not enough room on the server right now.";
    }

    // the browser can no longer read it: moved, changed or deleted since it was chosen
    if (error instanceof DOMException) {
        return "This file could not be read. Choose it again.";
    }

    return describeRefusal(error);
};

const refresh = (context: QueueContext) =>
    void context.queryClient.invalidateQueries({ queryKey: queryKeys.uploads.all() });

const send = async (file: QueuedFile, { toSend, context, abort }: Entry) => {
    const { api, chunkBytes } = context;

    try {
        const upload = toSend.copyOf
            ? await api.copy(toSend.copyOf, file.categoryId)
            : file.uploadId
              ? await api.get(file.uploadId)
              : await api.create(file.categoryId, toSend.candidate);

        change(file.key, { uploadId: upload.id });

        const status = await sendFile(
            api,
            toSend.file,
            upload,
            chunkBytes,
            sentBytes => change(file.key, { sentBytes }),
            abort.signal
        );

        settle(file.key, status);
    } catch (error) {
        if (!abort.signal.aborted) {
            change(file.key, {
                state: "failed",
                problem: describe(error),
                // gone from the API, so trying again starts over
                ...(error instanceof ApiError && error.status === 404 ? { uploadId: null } : {})
            });
        }
    }
};

const settle = (key: number, status: UploadStatus | undefined) => {
    switch (status) {
        case "checking":
        case "uploading":
            change(key, { state: "checking" });
            break;
        case "duplicate":
            change(key, { state: "duplicate" });
            break;
        case "refused":
            change(key, {
                state: "failed",
                uploadId: null,
                problem: "It did not arrive whole. Try again."
            });
            break;
        // not listed any more is as good: something was made of it
        default:
            change(key, { state: "done" });
    }
};

// what became of those that arrived, asked about together
const check = async () => {
    if (checking) {
        return;
    }

    checking = true;

    let context: QueueContext | undefined;

    try {
        while (files.some(f => f.state === "checking")) {
            const asked = files.filter(f => f.state === "checking");

            context = entries.get(asked[0]!.key)!.context;

            await new Promise(resolve => setTimeout(resolve, CHECK_EVERY_MS));

            try {
                const { uploads } = await context.api.getOverview();
                const found = new Map(uploads.map(u => [u.id, u.status]));

                for (const file of asked) {
                    settle(file.key, found.get(file.uploadId!));
                }
            } catch {
                // asked again: they are there, and only what became of them is not known
            }
        }
    } finally {
        checking = false;
    }

    if (context) {
        refresh(context);
    }
};

const run = () => {
    const sending = files.filter(f => f.state === "sending").length;
    const next = files.filter(f => f.state === "waiting").slice(0, AT_ONCE - sending);

    for (const file of next) {
        const entry = entries.get(file.key)!;

        change(file.key, { state: "sending" });
        void send(file, entry).then(() => {
            void check();
            run();

            if (!files.some(f => f.state === "waiting" || f.state === "sending")) {
                refresh(entry.context);
            }
        });
    }
};

// what arrived is kept, but the rest has to be chosen again
const warn = (evt: BeforeUnloadEvent) => {
    if (files.some(isUnfinished)) {
        evt.preventDefault();
    }
};

const forget = (gone: readonly QueuedFile[]) => {
    for (const { key, state, uploadId } of gone) {
        const entry = entries.get(key);

        entry?.abort.abort();
        entries.delete(key);

        // the reader has been told, so the API need not keep it to tell them
        if (entry && uploadId && state === "duplicate") {
            void entry.context.api
                .discard(uploadId)
                .then(() => refresh(entry.context))
                .catch(() => undefined);
        }
    }

    publish(files.filter(f => !gone.includes(f)));
};

export const enqueue = (categoryId: Uuid, toSend: readonly FileToSend[], context: QueueContext) => {
    window.addEventListener("beforeunload", warn);

    // what is over makes room for what is new
    if (!files.some(isUnfinished)) {
        forget(files.filter(f => f.state !== "failed"));
    }

    publish([
        ...files,
        ...toSend.map((item): QueuedFile => {
            const key = ++lastKey;

            entries.set(key, { toSend: item, context, abort: new AbortController() });

            return {
                key,
                name: item.file.name,
                size: item.file.size,
                categoryId,
                sentBytes: 0,
                state: "waiting",
                uploadId: item.resume,
                problem: undefined
            };
        })
    ]);
    run();
};

export const retry = (key: number) => {
    entries.get(key)!.abort = new AbortController();
    change(key, { state: "waiting", problem: undefined });
    run();
};

/*
   Sends no more of what is not there yet. What arrived is kept, as it may be most of a large
   video: the category lists it, to throw away or carry on with.
*/
export const stop = () => {
    const stopped = files.filter(f => f.state === "waiting" || f.state === "sending");
    const context = stopped.length > 0 ? entries.get(stopped[0]!.key)!.context : undefined;

    forget(stopped);

    if (context) {
        refresh(context);
    }
};

// once nothing is under way
export const clear = () => {
    forget(files);
    window.removeEventListener("beforeunload", warn);
};
