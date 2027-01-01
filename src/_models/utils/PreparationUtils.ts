import { Uuid } from "../Uuid";

/*
   What somebody uploads shows as soon as its thumbnails are made, and its other sizes come later,
   the largest perhaps much later: maw-media's docs/content-management.md, section 5.2. So any
   size but the smallest may be missing, and these say what can be done with a media item so far.

   Everything published other than by uploading has always been complete.
*/

// of a media item here, or of one behind a view only link
export interface Prepared {
    type: string;
    files: { scale: string; type: string }[];
}

// made first. enough for a tile, and not to look at
const SMALL = new Set(["qqvg", "qqvg-fill", "qvg", "qvg-fill", "nhd", "nhd-fill"]);

const isPoster = (file: { type: string }) => file.type === "video-poster";

// a video before it has anything but pictures of itself is shown as one of those
export const canPlay = (media: Prepared) =>
    media.type === "video" && media.files.some(f => !isPoster(f));

// can be looked at, or played, though maybe not in every size
export const isReady = (media: Prepared) =>
    media.type === "video" ? canPlay(media) : media.files.some(f => !SMALL.has(f.scale));

// every one has this, and it is made last
export const isComplete = (media: Prepared) =>
    media.files.some(f => f.scale === "full" && !isPoster(f));

const SOON_MS = 5 * 1000;
const LATE_MS = 5 * 60 * 1000;

// ids are uuids of version 7, which begin with when they were made
const madeAt = (id: Uuid) => parseInt(id.slice(0, 8) + id.slice(9, 13), 16);

/*
   When to ask again about things still being prepared, for a query's `refetchInterval`: soon for
   what was sent just now, and less and less often for what has waited long already, as it may be
   waiting for a computer that is switched off. Never, when there are none.
*/
export const askAgainIn = (ids: readonly Uuid[]) => {
    if (ids.length === 0) {
        return false;
    }

    const age = Date.now() - Math.max(...ids.map(madeAt));

    return Number.isNaN(age) ? LATE_MS : Math.min(Math.max(age / 10, SOON_MS), LATE_MS);
};
