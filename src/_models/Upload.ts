import { Uuid } from "./Uuid";

// a file the reader sent. maw-media's media.upload says what each of these means
export type UploadStatus = "uploading" | "checking" | "received" | "duplicate" | "refused";

export interface Upload {
    id: Uuid;
    categoryId: Uuid;
    categoryName: string;
    status: UploadStatus;
    reason: string | null;
    fileName: string;
    fileSize: number;
    fileModified: string | null;
    receivedBytes: number;
    created: string;
    // how making its thumbnails stands, which is when it shows. null before it is all there
    processing: "waiting" | "claimed" | "done" | "failed" | null;
}

// will be something else soon, without the reader doing anything
export const isUnderWay = (upload: Upload) =>
    upload.status === "checking" ||
    (upload.status === "received" && upload.processing !== "failed");

// what they sent that is no photo or video yet, and how much more they may send
export interface UploadOverview {
    usedBytes: number;
    // null for whoever is held back only by the disk
    allowedBytes: number | null;
    maxFileBytes: number;
    chunkBytes: number;
    // with their dot
    extensions: string[];
    uploads: Upload[];
}

export interface UploadProgress {
    receivedBytes: number;
    status: UploadStatus;
}

export interface UploadCandidate {
    name: string;
    size: number;
    modified: string;
    // in hex, for a file small enough to work it out
    sha256: string | null;
}

export interface UploadMatch {
    fileIndex: number;
    /*
       send: it is new. resume: part of it is there. here: the reader has it in this category.
       unfiled: they have it, in no category. elsewhere: in another. maybe: they have one of that name and size, but it was too large
       to tell whether it is the same
    */
    answer: "send" | "resume" | "here" | "unfiled" | "elsewhere" | "maybe";
    uploadId: Uuid | null;
    categoryId: Uuid | null;
    categoryName: string | null;
    // null while it is no photo yet
    mediaId: Uuid | null;
    // whether the one elsewhere can come here instead
    canMove: boolean;
}
