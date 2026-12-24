import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { GpsDetail } from "../../_models/GpsDetail";
import { Uuid } from "../../_models/Uuid";
import { formatGps } from "../../_models/utils/GpsUtils";
import { FarMeters, movedMeters, recordedLocation } from "./_movedGps";

export interface OverrideGroup<T> {
    // the coordinates they share, or undefined for the photos without an override
    override: GpsCoordinate | undefined;
    items: T[];
    // those the override moved further than FarMeters
    farIds: Uuid[];
    // how many different locations their files recorded
    spotsBefore: number;
    // undefined when none of them recorded one
    maxMeters: number | undefined;
}

/*
   Photos by the override they share, to tell those taken there from those an
   override swept up from somewhere else.

   Exactly the same coordinates, as an override applied in bulk leaves them, and
   as the admin review counts its spots. A single override is often the whole
   category, so the order within a group matters as much: furthest moved first,
   which puts the ones that do not belong together, and those with no original
   to go back to last.

   The groups with the most to look at come first, and the photos without an
   override last.
*/
export const groupByOverride = <T extends { id: Uuid }>(
    items: T[],
    gpsOf: (id: Uuid) => GpsDetail | undefined
): OverrideGroup<T>[] => {
    const byOverride = new Map<string, { item: T; gps: GpsDetail | undefined }[]>();

    for (const item of items) {
        const gps = gpsOf(item.id);
        const key = gps?.override ? formatGps(gps.override) : "";
        const members = byOverride.get(key);

        if (members) {
            members.push({ item, gps });
        } else {
            byOverride.set(key, [{ item, gps }]);
        }
    }

    return [...byOverride.values()]
        .map(members => {
            // the sort is stable, so photos moved equally far keep the order they were in
            const sorted = members
                .map(m => ({ ...m, meters: movedMeters(m.gps) }))
                .sort((a, b) => (b.meters ?? -1) - (a.meters ?? -1));
            const recorded = sorted.map(m => recordedLocation(m.gps)).filter(r => r !== undefined);

            return {
                override: sorted[0]?.gps?.override,
                items: sorted.map(m => m.item),
                farIds: sorted.filter(m => (m.meters ?? 0) > FarMeters).map(m => m.item.id),
                spotsBefore: new Set(recorded.map(formatGps)).size,
                maxMeters: sorted[0]?.meters
            };
        })
        .sort(
            (a, b) =>
                Number(!a.override) - Number(!b.override) ||
                b.farIds.length - a.farIds.length ||
                b.items.length - a.items.length
        );
};
