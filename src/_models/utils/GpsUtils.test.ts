import { describe, expect, it } from "vitest";

import { formatGps, getGoogleMapsUrl, parseGps, sameGps } from "./GpsUtils";

describe("GpsUtils", () => {
    const gps = { latitude: 40.4406, longitude: -79.9959 };

    it("formats as latitude,longitude", () => {
        expect(formatGps(gps)).toBe("40.4406,-79.9959");
    });

    // what is copied from one photo has to paste into another's override
    it("parses what it formats", () => {
        expect(parseGps(formatGps(gps))).toEqual(gps);
    });

    it("links to google maps at the spot", () => {
        expect(getGoogleMapsUrl(gps)).toBe(
            "https://www.google.com/maps/search/?api=1&query=40.4406,-79.9959"
        );
    });

    it("compares locations by value, with none equal only to none", () => {
        const here = { latitude: 1.5, longitude: -2 };

        expect(sameGps(here, { ...here })).toBe(true);
        expect(sameGps(undefined, undefined)).toBe(true);
        expect(sameGps(here, { latitude: 1.5, longitude: 2 })).toBe(false);
        expect(sameGps(here, undefined)).toBe(false);
        expect(sameGps(undefined, here)).toBe(false);
    });
});
