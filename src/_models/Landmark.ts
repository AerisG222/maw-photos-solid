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

const compassPoints = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

// "40 m NE" - how far, and which way from where the photograph was taken
export const describeDistance = (landmark: MediaLandmark) => {
    const point =
        compassPoints[Math.round((((landmark.bearingDegrees % 360) + 360) % 360) / 45) % 8];

    return `${Math.round(landmark.distanceMeters)} m ${point}`;
};
