import { AccountStatus } from "./AccountStatus";
import { Group } from "./Group";
import type { PendingPhotos } from "./Submission";
import { Uuid } from "./Uuid";

/*
   Categories and groups that belong to people, rather than to the site, and who sees what is
   in them. maw-media's docs/content-management.md, section 4, says how it works.
*/

// a category as whoever looks after it sees it. Apart from Category, as it may have no photos
export interface ManagedCategory {
    id: Uuid;
    year: number;
    slug: string;
    name: string;
    // a date with no time - see formatDay
    effectiveDate: string;
    modified: string;
    // null for one in the library
    ownerId: Uuid | null;
    ownerName: string | null;
    // shared with nobody but its owner and the admins
    isDraft: boolean;
    mediaCount: number;
}

// one the reader owns or is in. The counts are null in one that is not theirs
export interface OwnGroup extends Group {
    ownerName: string | null;
    memberCount: number | null;
    categoryCount: number | null;
    restrictedMediaCount: number | null;
}

export interface GroupMember {
    id: Uuid;
    name: string | null;
    email: string | null;
    emailVerified: boolean;
    added: string;
}

// somebody the reader may add to a group, or share with. `groupIds` are the reader's own
export interface KnownPerson {
    id: Uuid;
    name: string | null;
    groupIds: Uuid[];
}

export interface SharingGroup extends Group {
    ownerName: string | null;
    // the one that sees everything
    isAdmin: boolean;
    isShared: boolean;
    // an admin has to agree first
    needsReview: boolean;
    request: "waiting" | "declined" | null;
    // whether the people in it may add photos, for the category's owner to approve
    canContribute: boolean;
}

export interface CategorySharing {
    groups: SharingGroup[];
    // shared with by themselves, rather than through a group
    people: { id: Uuid; name: string | null }[];
    hideLocations: boolean;
}

// an owner asking to share with one of the site's groups
export interface ShareRequest {
    // of both, made here: the API knows it by the pair
    id: string;
    categoryId: Uuid;
    categoryName: string;
    categoryYear: number;
    categorySlug: string;
    mediaCount: number;
    groupId: Uuid;
    groupName: string;
    memberCount: number;
    requestedBy: Uuid;
    requestedByName: string | null;
    created: string;
}

export interface Invitation {
    id: Uuid;
    groupId: Uuid | null;
    groupName: string | null;
    email: string | null;
    created: string;
    expires: string;
    state: "waiting" | "accepted" | "revoked" | "expired";
    acceptedAt: string | null;
    acceptedBy: Uuid | null;
    acceptedByName: string | null;
}

// the token is in this answer and nowhere else
export interface InvitationLink {
    id: Uuid;
    token: string;
    expires: string;
}

export interface InvitationPreview {
    invitedBy: string;
    groupName: string | null;
    // false when there would be nothing to see yet
    hasPhotos: boolean;
    isForOneAddress: boolean;
}

export const nameOf = (person: { name: string | null }) => person.name ?? "somebody";

export const plural = (count: number, one: string, many = `${one}s`) =>
    `${count.toLocaleString()} ${count === 1 ? one : many}`;

// "a, b and c"
export const listNames = (names: readonly string[]) =>
    names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export const isMine = (thing: { ownerId: Uuid | null }, status: AccountStatus | undefined) =>
    !!status?.id && thing.ownerId === status.id;

/*
   Whether a category still needs something doing to it, so is worth finding apart from the
   rest: nobody can see it yet, or it has no photos.

   Not one of the library's that only admins see. That is how it is meant to be, and it is in
   the ordinary listing for them.
*/
export const isUnfinished = (
    category: Pick<ManagedCategory, "ownerId" | "isDraft" | "mediaCount">
) => category.mediaCount === 0 || (category.isDraft && !!category.ownerId);

// a few words on a category, wherever it is listed
export interface CategoryMark {
    text: string;
    // attention for what waits for the reader
    tone: "own" | "attention" | "quiet";
}

/*
   `category` is there for those the reader looks after, and `photos` where some are waiting.
   One that is not theirs is only marked as a draft, which nobody but an admin is shown.
*/
export const markCategory = (
    category: Pick<ManagedCategory, "ownerId" | "ownerName" | "isDraft"> | undefined,
    photos: PendingPhotos | undefined,
    status: AccountStatus | undefined
): CategoryMark[] => {
    const marks: CategoryMark[] = [];

    if (category && isMine(category, status)) {
        marks.push({ text: category.isDraft ? "your draft" : "yours", tone: "own" });
    } else if (category?.ownerId && category.isDraft) {
        marks.push({ text: `${category.ownerName ?? "somebody"}'s draft`, tone: "quiet" });
    }

    if (photos?.toApprove) {
        marks.push({ text: `${photos.toApprove.toLocaleString()} to approve`, tone: "attention" });
    }

    if (photos?.waiting) {
        marks.push({ text: `${photos.waiting.toLocaleString()} waiting`, tone: "quiet" });
    }

    if (photos?.declined) {
        marks.push({ text: `${photos.declined.toLocaleString()} declined`, tone: "quiet" });
    }

    return marks;
};

/*
   What to say before a category is shown to more people. They will also read each other's
   comments, which is easy to miss when each group only knows its own half.
*/
export const describeShare = (
    name: string,
    category: Pick<ManagedCategory, "mediaCount">,
    sharing: CategorySharing
) => {
    const others = [
        ...sharing.groups.filter(g => g.isShared && !g.isAdmin).map(g => g.name),
        ...sharing.people.map(nameOf)
    ];
    const photos =
        category.mediaCount === 0
            ? "the photos you add"
            : `its ${plural(category.mediaCount, "photo")}, and any you add later`;

    return [
        `${name} will see ${photos}.`,
        ...(others.length > 0
            ? [
                  `It is already shared with ${listNames(others)}. They will all see each other's comments, and the names on them.`
              ]
            : [])
    ].join(" ");
};

/*
   What to say before a category changes hands, `to` being who it goes to, or undefined for the
   library. The API's media.set_category_owner is what does all this.
*/
export const describeNewOwner = (
    to: string | undefined,
    category: Pick<ManagedCategory, "ownerId" | "ownerName">,
    status: AccountStatus | undefined
) => {
    const wasMine = isMine(category, status);
    const from = wasMine
        ? "you"
        : category.ownerId
          ? (category.ownerName ?? "somebody")
          : undefined;

    return [
        to
            ? `${to} will decide who sees it, and which photos go in it.`
            : "It will belong to the site, and no longer to anybody.",
        `The photos in it that belong to ${from ?? "the library"} go with it, unless they are in another category too. Any that somebody else added stay theirs.`,
        "Everybody it is shared with will still see it.",
        ...(from && !wasMine
            ? [`${from} will not, unless they are in a group it is shared with.`]
            : [])
    ];
};

export const describeInvitation = (invitation: Invitation, format: (date: string) => string) => {
    switch (invitation.state) {
        case "accepted":
            return `Accepted by ${invitation.acceptedByName ?? "somebody"}${invitation.acceptedAt ? `, ${format(invitation.acceptedAt)}` : ""}`;
        case "revoked":
            return "Revoked";
        case "expired":
            return `Not used in time, by ${format(invitation.expires)}`;
        default:
            return `Waiting, until ${format(invitation.expires)}`;
    }
};
