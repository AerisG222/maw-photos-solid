import { Uuid } from "./Uuid";

/*
   How the work on uploaded files is going, for an admin. maw-media's `media.get_processing_status`
   says what each of these is.
*/
export interface ProcessingStatus {
    // all of them, in the order they are done
    stages: {
        stage: number;
        // also those being tried again
        waiting: number;
        retrying: number;
        claimed: number;
        failed: number;
        oldest: string | null;
    }[];
    processors: Processor[];
    // the latest first, and not all of them if there are very many
    failures: ProcessingFailure[];
    archive: ArchiveStatus;
}

// second copies of what was uploaded, outside the server. Only what is published is to have one
export interface ArchiveStatus {
    waiting: number;
    bytes: number;
    // of those waiting
    failed: number;
    error: string | null;
    oldest: string | null;
    // has waited for a day, so nothing is making them
    isLate: boolean;
    archived: number;
    lastArchived: string | null;
}

export interface Processor {
    name: string;
    stages: number[];
    // or it is given nothing
    isCurrent: boolean;
    // should have asked again by now
    isSilent: boolean;
    lastSeen: string;
    workingOn: number[];
}

export interface ProcessingFailure {
    id: Uuid;
    stage: number;
    fileName: string | null;
    fileSize: number | null;
    userName: string | null;
    // null while there is nothing to show of it
    mediaId: Uuid | null;
    categoryName: string | null;
    categoryYear: number | null;
    categorySlug: string | null;
    error: string | null;
    claimedBy: string | null;
    finished: string | null;
}

// by number, as media.processing_task has them
const STAGES = ["", "Thumbnails", "Viewing size", "Video playback", "Full size"];

export const nameStage = (stage: number) => STAGES[stage] ?? `Stage ${stage}`;

// what is waiting that no processor still around would take
export const findStuck = ({ stages, processors }: ProcessingStatus) =>
    stages.filter(
        s =>
            s.waiting > 0 &&
            !processors.some(p => p.isCurrent && !p.isSilent && p.stages.includes(s.stage))
    );
