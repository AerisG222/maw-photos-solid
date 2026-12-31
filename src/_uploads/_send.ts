import { ApiError } from "../_contexts/api/ApiError";
import { UploadApi } from "../_contexts/api/uploads";
import { Upload, UploadProgress } from "../_models/Upload";

// a minute and a half or so of trying before it is left to the reader
const MAX_FAILURES = 7;
const MAX_WAIT_MS = 30_000;

const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const stop = () => {
            clearTimeout(timer);
            reject(signal.reason as Error);
        };
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", stop);
            resolve();
        }, ms);

        signal.addEventListener("abort", stop, { once: true });
    });

// 507 is the disk being full, which will not pass in a minute
const isPassing = (error: unknown) =>
    error instanceof ApiError
        ? error.status === 429 || (error.status >= 500 && error.status !== 507)
        : error instanceof TypeError;

/*
   Sends what is missing of a file, one chunk after another, and gives the status it then has.

   The API has the last word on how much is there. A chunk that does not go where the file ends
   is answered with where it does - the answer to the one before was lost, say - and after a
   broken connection it is asked, so nothing is sent twice but the chunk that broke.
*/
export const sendFile = async (
    api: Pick<UploadApi, "get" | "append">,
    file: Blob,
    upload: Upload,
    chunkBytes: number,
    onProgress: (receivedBytes: number) => void,
    signal: AbortSignal,
    firstWaitMs = 1000
) => {
    let at: UploadProgress = upload;
    let failures = 0;

    onProgress(at.receivedBytes);

    // also when all of it is there, as that has not been noted then: an empty chunk sees to it
    while (at.status === "uploading") {
        signal.throwIfAborted();

        try {
            const offset = at.receivedBytes;

            // read here rather than by the request, where a file that is gone by now looks like a
            // broken connection
            const chunk = await file.slice(offset, offset + chunkBytes).arrayBuffer();

            at = await api.append(upload.id, offset, new Blob([chunk]), signal);
            failures = 0;
        } catch (error) {
            signal.throwIfAborted();
            failures++;

            if (failures > MAX_FAILURES) {
                throw error;
            }

            if (error instanceof ApiError && error.status === 409) {
                at = error.body as UploadProgress;

                // the first time it is only out of step. After that something else is sending it
                if (failures > 1) {
                    await wait(Math.min(firstWaitMs * 2 ** failures, MAX_WAIT_MS), signal);
                }
            } else if (isPassing(error)) {
                await wait(Math.min(firstWaitMs * 2 ** (failures - 1), MAX_WAIT_MS), signal);

                // still out of reach is one more failure, found out by the next chunk
                at = await api.get(upload.id).catch((): UploadProgress => at);
            } else {
                throw error;
            }
        }

        onProgress(at.receivedBytes);
    }

    return at.status;
};
