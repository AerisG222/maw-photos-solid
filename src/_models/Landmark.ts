/*
   A named thing near where a photograph was taken - a statue, a church, a
   bridge - as Wikipedia knows it. The API finds them in the background, so a
   photograph from somewhere not looked up yet simply has none.

   `id` is the Wikidata item, which is also what the summary is asked for by.
   `bearingDegrees` runs from the photograph to the landmark, clockwise from
   true north.
*/
export interface MediaLandmark {
    id: string;
    title: string;
    distanceMeters: number;
    bearingDegrees: number;
}

/*
   A landmark's Wikipedia overview, fetched through the API so the page's CSP
   keeps Wikipedia out of connect-src. The thumbnail is the one thing loaded
   from Wikimedia directly.
*/
export interface LandmarkSummary {
    title: string;
    description: string | null;
    extract: string | null;
    thumbnailUrl: string | null;
    articleUrl: string;
}

/*
   A landmark type (a Wikidata class) as the admin review sees it. A landmark
   is hidden only when every type it has is hidden, so hiding "pub" hides a pub
   but not a pub that is also a listed building.

   `hidden` is what applies now; `hiddenByRule` is what the built-in deny list
   alone says; `hiddenOverride` is an admin's decision, null when none. `gone`
   types mean an undated landmark no longer stands - decided by the API, not
   here. `label` is null for a type Wikidata has no English name for, or one
   not fetched yet.
*/
export interface LandmarkType {
    id: string;
    label: string | null;
    landmarkCount: number;
    hidden: boolean;
    hiddenByRule: boolean;
    hiddenOverride: boolean | null;
    gone: boolean;
}

const compassPoints = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

// "40 m NE" - how far, and which way from where the photograph was taken
export const describeDistance = (landmark: MediaLandmark) => {
    const point =
        compassPoints[Math.round((((landmark.bearingDegrees % 360) + 360) % 360) / 45) % 8];

    return `${Math.round(landmark.distanceMeters)} m ${point}`;
};
