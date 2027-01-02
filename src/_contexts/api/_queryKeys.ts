import { Uuid } from "../../_models/Uuid";

/*
   Every cache key the app uses, in one place.

   These are built here rather than written inline because several of them are
   also *matched* - the favorite toggles patch every cached list holding the item
   instead of refetching it, and those predicates have to agree with the keys
   exactly. Written out at both ends, a rename in one file silently stops the
   patching in another, and the symptom is a heart that does not update rather
   than an error. Constructing and matching from the same definitions removes
   that class of drift.
*/

// the media feeds are keyed by their filter as well as their subject, so two
// filters never share an entry. Structural rather than imported to keep this
// module free of dependencies on the hooks that use it.
interface FeedFilter {
    readonly favoritesOnly: boolean;
    readonly mediaType?: string | undefined;
    readonly seed?: number | undefined;
}

// which slice of the place tree a listing asked for. Structural for the same
// reason as FeedFilter above
interface PlaceListFilter {
    readonly parentId?: string | undefined;
    readonly search?: string | undefined;
}

export const queryKeys = {
    auth: {
        accountStatus: () => ["auth", "account-status"] as const,
        signIns: () => ["auth", "sign-ins"] as const,
        // whose account a link or code is for
        signInToken: (token: string | undefined) => ["auth", "sign-in-token", token] as const,
        // who an invitation is from
        invitation: (token: string | undefined) => ["auth", "invitation", token] as const,
        // what a view only link shows, which somebody wants to keep
        keepAccess: (token: string | undefined) => ["auth", "keep-access", token] as const,
        // whether the reader sees it without the link
        linkAccess: (token: string | undefined) => ["auth", "link-access", token] as const
    },
    config: {
        scales: () => ["config", "scales"] as const
    },
    stats: {
        all: () => ["stats"] as const,
        year: (year: number) => ["stats", year] as const,
        // the state of the data - an admin's question only
        admin: () => ["stats", "admin"] as const,
        // the categories whose GPS overrides want checking - likewise
        gpsOverrides: () => ["stats", "gps-overrides"] as const
    },
    categories: {
        all: () => ["categories"] as const,
        years: () => ["categories", "years"] as const,
        forYear: (year: number) => ["categories", "year", year] as const,
        withoutGpsForYear: (year: number) => ["categories", "year", year, "no-gps"] as const,
        // the id of one the year's list leaves out, by its address
        unlisted: (year: number, slug: string) => ["categories", "unlisted", year, slug] as const,
        detail: (id: Uuid | undefined) => ["categories", id] as const,
        media: (id: Uuid | undefined) => ["categories", id, "media"] as const,
        gps: (id: Uuid | undefined) => ["categories", id, "gps"] as const,
        // who the category is granted to - an admin's question only
        groups: (id: Uuid | undefined) => ["categories", id, "groups"] as const,
        searchRoot: () => ["categories", "search"] as const,
        search: (term: string, filters: { f?: boolean; t?: string } = {}) =>
            ["categories", "search", term, filters] as const
    },
    media: {
        all: () => ["media"] as const,
        random: () => ["media", "random"] as const,
        detail: (id: Uuid | undefined) => ["media", id] as const,
        metadata: (id: Uuid | undefined) => ["media", id, "metadata"] as const,
        comments: (id: Uuid | undefined) => ["media", id, "comments"] as const,
        gps: (id: Uuid | undefined) => ["media", id, "gps"] as const,
        faces: (id: Uuid | undefined) => ["media", id, "faces"] as const,
        // the groups one media is restricted to - an admin's question only
        groups: (id: Uuid | undefined) => ["media", id, "groups"] as const,
        // the chain of places one media was taken at. Keyed under the media
        // rather than under places because it is asked with a media id in hand -
        // it is the one read that runs the tree backwards
        places: (id: Uuid | undefined) => ["media", id, "places"] as const,
        // the landmarks near where one media was taken. Under the media for the
        // same reason as places, and so a moved photograph drops both together
        landmarks: (id: Uuid | undefined) => ["media", id, "landmarks"] as const
    },
    // a landmark's Wikipedia overview - the same for every photograph near it
    landmarks: {
        summary: (id: string | undefined) => ["landmarks", id, "summary"] as const,
        // every type landmarks carry, for the admin review
        types: () => ["landmarks", "types"] as const
    },
    /*
       Who may see and do what, for whoever manages users. One root, because one
       change reaches several of them: letting somebody in moves them from one
       list to another, and into the counts of a third.
    */
    access: {
        all: () => ["access"] as const,
        users: () => ["access", "users"] as const,
        pending: () => ["access", "pending"] as const,
        groups: () => ["access", "groups"] as const,
        roles: () => ["access", "roles"] as const,
        permissions: () => ["access", "permissions"] as const,
        history: (id: Uuid) => ["access", "history", id] as const,
        // owners asking to share with one of the site's groups
        shareRequests: () => ["access", "share-requests"] as const
    },
    /*
       What people own and who they share it with. One root for the same reason: putting
       somebody in a group changes who is in it, who can still be added, and what is counted.
    */
    sharing: {
        all: () => ["sharing"] as const,
        categories: () => ["sharing", "categories"] as const,
        category: (id: Uuid) => ["sharing", "categories", id] as const,
        // who one category is shared with, and could be
        audience: (id: Uuid | undefined) => ["sharing", "categories", id, "audience"] as const,
        // the groups a photo in it can be restricted to
        restrictable: (id: Uuid | undefined) =>
            ["sharing", "categories", id, "restrictable"] as const,
        // photos added to one category that are not in it yet
        waiting: (id: Uuid | undefined) => ["sharing", "categories", id, "waiting"] as const,
        groups: () => ["sharing", "groups"] as const,
        members: (id: Uuid) => ["sharing", "groups", id, "members"] as const,
        people: () => ["sharing", "people"] as const,
        // who a category can be given to
        owners: () => ["sharing", "owners"] as const,
        invitations: () => ["sharing", "invitations"] as const,
        // view only links, to one category or to all
        links: (id: Uuid | undefined) => ["sharing", "links", id ?? "all"] as const,
        // who joined by one link
        linkPeople: (id: Uuid) => ["sharing", "links", id, "people"] as const,
        submissions: () => ["sharing", "submissions"] as const,
        unfiled: () => ["sharing", "unfiled"] as const
    },
    // what the reader sent that is no photo or video yet
    uploads: {
        all: () => ["uploads"] as const
    },
    // how the work on uploaded files is going - an admin's question only
    processing: {
        status: () => ["processing"] as const
    },
    // what a view only link shows whoever opens it
    sharedCategory: (linkId: Uuid | undefined) => ["shared", linkId] as const,
    // every group a media can be restricted to, for the picker
    groups: {
        all: () => ["groups"] as const
    },
    /*
       Which media are restricted, across the library or within one category.
       Their own root rather than under categories or media, so a change to any
       restriction can drop every listing of them at once without also dropping
       the media themselves.
    */
    restrictions: {
        all: () => ["restrictions"] as const,
        library: () => ["restrictions", "library"] as const,
        category: (id: Uuid | undefined) => ["restrictions", "category", id] as const
    },
    people: {
        all: () => ["people"] as const,
        media: (id: Uuid | undefined, filter: FeedFilter) =>
            ["people", id, "media", filter] as const,
        categories: (id: Uuid | undefined, filter: FeedFilter) =>
            ["people", id, "categories", filter] as const
    },
    /*
       The place tree. `list` is keyed by the whole request rather than by parent
       alone because a search ignores the parent and answers from anywhere in the
       tree - two listings that must never share an entry.
    */
    places: {
        all: () => ["places"] as const,
        list: (filter: PlaceListFilter) => ["places", "list", filter] as const,
        detail: (id: Uuid | undefined) => ["places", id] as const,
        ancestors: (id: Uuid | undefined) => ["places", id, "ancestors"] as const,
        media: (id: Uuid | undefined) => ["places", id, "media"] as const,
        categories: (id: Uuid | undefined, filter: FeedFilter) =>
            ["places", id, "categories", filter] as const
    },
    clans: {
        all: () => ["clans"] as const,
        media: (id: Uuid | undefined, filter: FeedFilter) =>
            ["clans", id, "media", filter] as const,
        categories: (id: Uuid | undefined, filter: FeedFilter) =>
            ["clans", id, "categories", filter] as const
    }
};

// the subjects a feed can be about
const isFeedKey = (key: readonly unknown[]) =>
    key[0] === "people" || key[0] === "clans" || key[0] === "places";

/*
   The shapes the cache patchers match on. Each names the group of entries it
   covers rather than restating a key, so a caller reads what it is looking for
   instead of an index into an array.
*/
export const queryKeyMatches = {
    // the per-year category lists behind the grid and list views. Length pins it
    // to the lists themselves, leaving the no-gps variant alone
    categoriesForAnyYear: (key: readonly unknown[]) =>
        key[0] === "categories" && key[1] === "year" && key.length === 3,

    categorySearch: (key: readonly unknown[]) => key[0] === "categories" && key[1] === "search",

    // the media held for each category
    categoryMedia: (key: readonly unknown[]) => key[0] === "categories" && key[2] === "media",

    // every person, clan and place feed, whatever filter it was fetched under
    feedMedia: (key: readonly unknown[]) => isFeedKey(key) && key[2] === "media",

    // the categories each of those subjects turns up in, likewise
    feedCategories: (key: readonly unknown[]) => isFeedKey(key) && key[2] === "categories",

    // the place listings, whichever level or search term produced them. Pinned
    // to the lists so the single-place and ancestor entries - which hold a
    // different shape - are left alone
    placeList: (key: readonly unknown[]) => key[0] === "places" && key[1] === "list",

    // the place chains held against a media. They carry the same Place objects as
    // the listings above, so a cover published from anywhere has to reach both
    mediaPlaces: (key: readonly unknown[]) => key[0] === "media" && key[2] === "places",

    // the restriction held against each media an admin has looked at
    mediaGroups: (key: readonly unknown[]) => key[0] === "media" && key[2] === "groups",

    // the landmarks held against each media - all of them change when a type is
    // hidden or shown
    mediaLandmarks: (key: readonly unknown[]) => key[0] === "media" && key[2] === "landmarks"
};
