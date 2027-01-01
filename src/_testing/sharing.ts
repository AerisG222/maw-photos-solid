import { AccountStatus } from "../_models/AccountStatus";
import {
    CategorySharing,
    Invitation,
    ManagedCategory,
    OwnGroup,
    SharingGroup
} from "../_models/Sharing";
import { ShareLink } from "../_models/ShareLink";
import { SubmissionDto } from "../_models/Submission";
import { id } from "./access";
import { answering } from "./api";
import { signedIn } from "./auth";

// people with things of their own: anna, whose category it is, and max, a friend

export const statusOf = (name: string, permissions: string[] = [], isAdmin = false) =>
    ({ id: id(name), status: "active", isAdmin, permissions }) as unknown as AccountStatus;

export const signedInAs = (name: string, permissions: string[] = [], isAdmin = false) =>
    signedIn({
        user: { email: `${name}@example.test`, sub: `google-oauth2|${name}` },
        accountStatus: statusOf(name, permissions, isAdmin)
    });

export const managed = (over: Partial<ManagedCategory> = {}): ManagedCategory => ({
    id: id("hike"),
    year: 2027,
    slug: "hike",
    name: "Hike",
    effectiveDate: "2027-07-04",
    modified: "2027-07-05T12:00:00Z",
    ownerId: id("anna"),
    ownerName: "Anna",
    isDraft: true,
    mediaCount: 3,
    ...over
});

export const sharingGroup = (name: string, over: Partial<SharingGroup> = {}): SharingGroup => ({
    id: id(name),
    name,
    ownerId: id("anna"),
    ownerName: "Anna",
    isAdmin: false,
    isShared: false,
    needsReview: false,
    request: null,
    canContribute: false,
    ...over
});

export const audience = (over: Partial<CategorySharing> = {}): CategorySharing => ({
    groups: [],
    people: [],
    hideLocations: false,
    ...over
});

export const ownGroup = (name: string, over: Partial<OwnGroup> = {}): OwnGroup => ({
    id: id(name),
    name,
    ownerId: id("anna"),
    ownerName: "Anna",
    memberCount: 2,
    categoryCount: 1,
    restrictedMediaCount: 0,
    ...over
});

export const invitation = (name: string, over: Partial<Invitation> = {}): Invitation => ({
    id: id(name),
    groupId: id("friends"),
    groupName: "friends",
    email: null,
    created: "2027-07-01T12:00:00Z",
    expires: "2027-07-08T12:00:00Z",
    state: "waiting",
    acceptedAt: null,
    acceptedBy: null,
    acceptedByName: null,
    ...over
});

export const shareLink = (name: string, over: Partial<ShareLink> = {}): ShareLink => ({
    id: id(name),
    categoryId: id("hike"),
    categoryName: "Hike",
    categoryYear: 2027,
    categorySlug: "hike",
    label: name,
    token: `${name}-token`,
    state: "working",
    created: "2027-07-01T12:00:00Z",
    createdBy: id("anna"),
    createdByName: "Anna",
    expires: null,
    lastUsed: null,
    canJoin: false,
    joinedCount: 0,
    ...over
});

// max added it to anna's category, unless said otherwise
export const submission = (name: string, over: Partial<SubmissionDto> = {}): SubmissionDto => ({
    media: {
        id: id(name),
        categoryId: id("hike"),
        categoryYear: 2027,
        categorySlug: "hike",
        type: "photo",
        slug: name,
        isFavorite: false,
        files: [
            { id: id(`${name}-file`), scale: "qqvg-fill", type: "photo", path: `/${name}.avif` }
        ]
    } as unknown as SubmissionDto["media"],
    categoryName: "Hike",
    categoryOwnerId: id("anna"),
    submittedBy: id("max"),
    submittedByName: "Max",
    created: "2027-07-05T12:00:00Z",
    declinedAt: null,
    reason: null,
    canDecide: true,
    isYours: false,
    original: null,
    ...over
});

// reads from `served` by path, writes recorded as `METHOD path` with their body
export const servingSharing = (
    served: Record<string, unknown>,
    write?: (request: string) => unknown
) => {
    const written: [request: string, body: unknown][] = [];

    answering((path, init) => {
        const method = init?.method ?? "GET";

        if (method === "GET") {
            return served[path] ?? [];
        }

        const request = `${method} ${path}`;

        written.push([
            request,
            init?.body ? (JSON.parse(init.body as string) as unknown) : undefined
        ]);

        return write?.(request) ?? new Response(null, { status: 204 });
    });

    return written;
};
