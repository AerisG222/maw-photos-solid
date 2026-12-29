import { format, parseISO } from "date-fns";

import { Uuid } from "./Uuid";

// a view only link to a category - maw-media's docs/content-management.md, section 4.9
export interface ShareLink {
    id: Uuid;
    categoryId: Uuid;
    categoryName: string;
    categoryYear: number;
    categorySlug: string;
    label: string | null;
    // null once it is off, or if it can no longer be read back
    token: string | null;
    state: "working" | "off" | "ended";
    created: string;
    createdBy: Uuid;
    createdByName: string;
    // null for one that works until it is turned off
    expires: string | null;
    lastUsed: string | null;
    // whether somebody looking may sign in to keep access, and how many of those still have it by
    // themselves
    canJoin: boolean;
    joinedCount: number;
}

export const describeLinkState = (
    link: Pick<ShareLink, "state" | "expires">,
    formatMoment: (date: string) => string
) => {
    if (link.state === "off") {
        return "Turned off";
    }

    if (!link.expires) {
        return "Works until you turn it off";
    }

    return `${link.state === "ended" ? "Ended" : "Works until"} ${formatMoment(link.expires)}`;
};

// those nobody has opened for longest first, which are the ones to wonder about
export const byLastUsed = (a: ShareLink, b: ShareLink) =>
    Date.parse(a.lastUsed ?? a.created) - Date.parse(b.lastUsed ?? b.created);

// as an input of the type datetime-local has it: by the reader's own clock, to the minute
export const toLocalInput = (moment: string | null) =>
    moment ? format(parseISO(moment), "yyyy-MM-dd'T'HH:mm") : "";

/*
   Back again, `was` being what the input was filled from. Left alone it is that and not the
   minute it was shown as, or renaming a link that has ended would be refused for ending it in
   the past.
*/
export const fromLocalInput = (value: string, was: string | null = null) => {
    if (value === toLocalInput(was)) {
        return was;
    }

    return value ? new Date(value).toISOString() : null;
};
