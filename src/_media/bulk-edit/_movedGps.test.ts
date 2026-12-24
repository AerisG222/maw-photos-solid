import { expect, test } from "vitest";

import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { Uuid } from "../../_models/Uuid";
import { formatMeters, movedMeters, recordedLocation } from "./_movedGps";

const at = (latitude: number, longitude: number): GpsCoordinate => ({ latitude, longitude });

const gps = (recorded?: GpsCoordinate, override?: GpsCoordinate) => ({
    mediaId: "m" as Uuid,
    recorded,
    override
});

test("measures an override from what the file recorded", () => {
    // a hundredth of a degree of latitude
    expect(movedMeters(gps(at(50, 20), at(50.01, 20)))).toBeCloseTo(1112, 0);
    // and of longitude, which is shorter this far north
    expect(movedMeters(gps(at(60, 20), at(60, 20.01)))).toBeCloseTo(556, 0);
    expect(movedMeters(gps(at(50, 20), at(50, 20)))).toBe(0);
});

test("nothing moved without both", () => {
    expect(movedMeters(undefined)).toBeUndefined();
    expect(movedMeters(gps(at(50, 20)))).toBeUndefined();
    expect(movedMeters(gps(undefined, at(50, 20)))).toBeUndefined();
});

test("0, 0 is a camera without a fix, not a place", () => {
    expect(recordedLocation(gps(at(0, 0)))).toBeUndefined();
    expect(movedMeters(gps(at(0, 0), at(50, 20)))).toBeUndefined();
    // on the equator is somewhere
    expect(recordedLocation(gps(at(0, 20)))).toEqual(at(0, 20));
});

test("reads in meters, then kilometers", () => {
    expect([0.4, 85.2, 999.7, 1707, 9960, 45641].map(formatMeters)).toEqual([
        "0 m",
        "85 m",
        "1.0 km",
        "1.7 km",
        "10 km",
        "46 km"
    ]);
});
