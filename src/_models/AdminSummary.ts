/*
   The state of the data, for an admin: how much there is, how big it is, and how
   much the background jobs still have to do. Counted live by the API
   (`media.get_admin_summary` says what each figure means).

   Sizes are in bytes, durations in seconds, and dates are ISO instants - null
   when that job has never got anything done.
*/
export interface AdminSummary {
    library: {
        categories: number;
        media: number;
        mediaWithoutCategory: number;
        mediaWithoutLocation: number;
        mediaWithLocationOverride: number;
        types: { type: string; media: number; duration: number }[];
    };
    files: {
        files: number;
        bytes: number;
        scales: { scale: string; files: number; bytes: number }[];
    };
    locations: {
        total: number;
        // no photo or video refers to them
        unused: number;
        awaitingGeocode: number;
        geocodedWithoutPlace: number;
        mediaAwaitingCorrection: number;
        places: number;
        pointsOfInterest: number;
        lastGeocoded: string | null;
    };
    landmarks: {
        total: number;
        shown: number;
        types: number;
        typesAwaitingFetch: number;
        lastLookedUp: string | null;
    };
    // squares of about 100m holding media; total is lookedUp + failed + neverTried
    landmarkAreas: {
        total: number;
        lookedUp: number;
        failed: number;
        neverTried: number;
        dueNow: number;
        mediaWaiting: number;
    };
    people: {
        named: number;
        unnamed: number;
        setAside: number;
        faces: number;
        facesUnassigned: number;
    };
    // favorites are counted per user: one category two people like is two
    activity: {
        users: number;
        comments: number;
        favoriteMedia: number;
        favoriteCategories: number;
    };
    database: {
        bytes: number;
        // `rows` is an estimate, null for a table not analyzed yet
        tables: { name: string; bytes: number; rows: number | null }[];
    };
}
