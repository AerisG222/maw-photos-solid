import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { GpsDetail } from "../../_models/GpsDetail";

/*
   How far an override moved a photo from where its file says it was taken.

   The same rule as the admin review, `media.get_gps_override_review` in
   maw-media, so the photos marked in bulk edit are the ones it counted.
*/

// past this an override is more than a tidied-up GPS fix
export const FarMeters = 500;

const EARTH_RADIUS_METERS = 6371008.8;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

const distanceMeters = (from: GpsCoordinate, to: GpsCoordinate) => {
    const a =
        Math.sin(radians(to.latitude - from.latitude) / 2) ** 2 +
        Math.cos(radians(from.latitude)) *
            Math.cos(radians(to.latitude)) *
            Math.sin(radians(to.longitude - from.longitude) / 2) ** 2;

    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
};

// what the file recorded - except 0, 0, which is a camera without a fix
export const recordedLocation = (gps: GpsDetail | undefined) =>
    gps?.recorded && (gps.recorded.latitude !== 0 || gps.recorded.longitude !== 0)
        ? gps.recorded
        : undefined;

// undefined unless there is both a recorded location and an override of it
export const movedMeters = (gps: GpsDetail | undefined) => {
    const recorded = recordedLocation(gps);

    return recorded && gps?.override ? distanceMeters(recorded, gps.override) : undefined;
};

// `85 m`, `1.7 km`, `46 km`
export const formatMeters = (meters: number) => {
    if (Math.round(meters) < 1000) {
        return `${Math.round(meters)} m`;
    }

    const km = meters / 1000;

    return `${km < 9.95 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`;
};
