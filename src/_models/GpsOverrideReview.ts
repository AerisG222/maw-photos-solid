import { Uuid } from "./Uuid";

// a category where an override replaced locations the files recorded, and how far it moved them
export interface GpsOverrideReview {
    categoryId: Uuid;
    categoryName: string;
    categoryYear: number;
    categorySlug: string;
    mediaCount: number;
    // whose file recorded a location, and how many of those an override moved
    withRecorded: number;
    overridden: number;
    // moved further than FarMeters - see _media/bulk-edit/_movedGps.ts
    movedFar: number;
    // how many different locations the overridden had, and have now
    spotsBefore: number;
    spotsAfter: number;
    medianMeters: number;
    maxMeters: number;
}
