import { UploadApi } from "../_contexts/api/uploads";
import { UploadCandidate, UploadMatch, UploadOverview } from "../_models/Upload";
import { Uuid } from "../_models/Uuid";

// a browser reads the whole of a file into memory to hash it
const MAX_HASHED_BYTES = 200_000_000;
// what the API takes at once
const MAX_ASKED = 1000;

const VIDEO = /\.(mov|mp4)$/i;

export interface ChosenFile {
    file: File;
    candidate: UploadCandidate;
    match: UploadMatch;
}

const hash = async (file: File) => {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());

    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
};

// why a file can not be sent, for those where that is known before trying
export const whyNot = (
    file: File,
    overview: Pick<UploadOverview, "extensions" | "maxFileBytes">
) => {
    const name = file.name.toLowerCase();

    if (!overview.extensions.some(extension => name.endsWith(extension))) {
        return "not a kind of photo or video this can take";
    }

    if (file.size === 0) {
        return "empty";
    }

    return file.size > overview.maxFileBytes ? "too large" : undefined;
};

/*
   Photos before videos, and small before large: nothing can be made of a file until all of it
   is there, so this has the most to look at soonest.
*/
export const inOrder = (files: readonly File[]) =>
    [...files].sort(
        (a, b) => Number(VIDEO.test(a.name)) - Number(VIDEO.test(b.name)) || a.size - b.size
    );

/*
   Asks what to do with each file, so that one the API has already is not sent again. Only to
   save time: it checks for itself once a file is there.
*/
export const findUploads = async (
    api: Pick<UploadApi, "find">,
    categoryId: Uuid,
    files: readonly File[],
    onLooked: (count: number) => void,
    signal: AbortSignal
) => {
    const chosen: ChosenFile[] = [];

    for (let start = 0; start < files.length; start += MAX_ASKED) {
        const batch = files.slice(start, start + MAX_ASKED);
        const candidates: UploadCandidate[] = [];

        // one at a time, as each is held in memory whole
        for (const file of batch) {
            signal.throwIfAborted();
            candidates.push({
                name: file.name,
                size: file.size,
                modified: new Date(file.lastModified).toISOString(),
                sha256: file.size <= MAX_HASHED_BYTES ? await hash(file) : null
            });
            onLooked(start + candidates.length);
        }

        const matches = await api.find(categoryId, candidates);

        signal.throwIfAborted();
        matches.forEach(match =>
            chosen.push({
                file: batch[match.fileIndex]!,
                candidate: candidates[match.fileIndex]!,
                match
            })
        );
    }

    return chosen;
};
