import { AccountStatus } from "./AccountStatus";
import { Media } from "./Media";
import { MediaFile } from "./MediaFile";
import { MediaType } from "./MediaType";
import { Uuid } from "./Uuid";

// a photo added to a category that is not in it: it waits to be approved, or was declined
export interface Submission {
    // of the category and the photo, made here: more than one category can have declined a photo
    id: string;
    media: Media;
    categoryName: string;
    // null for the library's
    categoryOwnerId: Uuid | null;
    submittedBy: Uuid;
    submittedByName: string | null;
    created: string;
    // null while it waits
    declinedAt: string | null;
    reason: string | null;
    // to approve or decline
    canDecide: boolean;
    // to withdraw
    isYours: boolean;
    // the file as it was sent, where there is one that the reader may download
    original: OriginalFile | null;
}

export interface OriginalFile {
    uploadId: Uuid;
    fileName: string;
}

export interface CategorySubmissions {
    canAdd: boolean;
    // what the reader adds waits for somebody else to approve it
    needsApproval: boolean;
    // the reader decides what goes in: its owner, and admins
    canDecide: boolean;
    submissions: Submission[];
}

// a photo of the reader's that is in no category, nor waiting for one
export interface UnfiledMedia {
    id: Uuid;
    slug: string;
    type: MediaType;
    created: string;
    files: MediaFile[];
}

export type SubmissionDto = Omit<Submission, "id">;

export const mapSubmission = (dto: SubmissionDto): Submission => ({
    ...dto,
    id: `${dto.media.categoryId}/${dto.media.id}`
});

// what one person added to one category, which is what gets decided about together
export interface SubmissionBatch {
    id: string;
    categoryId: Uuid;
    categoryName: string;
    categoryOwnerId: Uuid | null;
    submittedByName: string | null;
    submissions: Submission[];
}

// in the order they came in, which has a category's together
export const batchSubmissions = (submissions: readonly Submission[]): SubmissionBatch[] => {
    const batches = new Map<string, SubmissionBatch>();

    for (const submission of submissions) {
        const { categoryId } = submission.media;
        const id = `${categoryId}/${submission.submittedBy}`;
        const batch = batches.get(id);

        if (batch) {
            batch.submissions.push(submission);
        } else {
            batches.set(id, {
                id,
                categoryId,
                categoryName: submission.categoryName,
                categoryOwnerId: submission.categoryOwnerId,
                submittedByName: submission.submittedByName,
                submissions: [submission]
            });
        }
    }

    // one category after another, whoever added to it
    const order = [...batches.values()];
    const first = new Map<Uuid, number>();

    order.forEach((b, i) => first.set(b.categoryId, first.get(b.categoryId) ?? i));

    return order.sort((a, b) => first.get(a.categoryId)! - first.get(b.categoryId)!);
};

/*
   Theirs to answer, rather than only possible for them: an admin may decide about anybody's
   category, but one with an owner has somebody who will.
*/
export const isWaitingFor = (submission: Submission, status: AccountStatus | undefined) =>
    submission.canDecide &&
    !submission.declinedAt &&
    (submission.categoryOwnerId === null || submission.categoryOwnerId === status?.id);

// how many photos on their way into one category concern the reader
export interface PendingPhotos {
    // theirs to answer
    toApprove: number;
    // somebody else's to: those they added, and for an admin those in another's category
    waiting: number;
    // of those they added
    declined: number;
}

// by category, leaving out those with none
export const countPending = (
    submissions: readonly Submission[],
    status: AccountStatus | undefined
) => {
    const counts = new Map<Uuid, PendingPhotos>();

    for (const submission of submissions) {
        // declined by the reader, so done with
        if (submission.declinedAt && !submission.isYours) {
            continue;
        }

        const { categoryId } = submission.media;
        const count = counts.get(categoryId) ?? { toApprove: 0, waiting: 0, declined: 0 };

        if (submission.declinedAt) {
            count.declined++;
        } else if (isWaitingFor(submission, status)) {
            count.toApprove++;
        } else {
            count.waiting++;
        }

        counts.set(categoryId, count);
    }

    return counts;
};
