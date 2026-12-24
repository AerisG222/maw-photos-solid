import { expect, test } from "vitest";

import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { Uuid } from "../../_models/Uuid";
import { groupByOverride } from "./_overrideGroups";

const at = (latitude: number, longitude: number): GpsCoordinate => ({ latitude, longitude });
const here = at(50, 20);
const elsewhere = at(10, 10);

const located: Record<string, { recorded?: GpsCoordinate; override?: GpsCoordinate }> = {
    plain: { recorded: here },
    alone: { override: elsewhere },
    alsoAlone: { override: elsewhere },
    another: { override: elsewhere },
    noOriginal: { override: here },
    near: { recorded: at(50.001, 20), override: here },
    far: { recorded: at(50.01, 20), override: here },
    further: { recorded: at(50.02, 20), override: here },
    alsoFar: { recorded: at(50.01, 20), override: here }
};

const group = (...ids: string[]) =>
    groupByOverride(
        ids.map(id => ({ id: id as Uuid })),
        id =>
            located[id] && {
                mediaId: id,
                recorded: located[id].recorded,
                override: located[id].override
            }
    );

const ids = (groups: ReturnType<typeof group>) => groups.map(g => g.items.map(i => i.id));

test("one group for each override, furthest moved first and no original last", () => {
    const [shared] = group("noOriginal", "near", "far", "further", "alsoFar");

    expect(shared!.override).toEqual(here);
    expect(shared!.items.map(i => i.id)).toEqual([
        "further",
        "far",
        "alsoFar",
        "near",
        "noOriginal"
    ]);
    expect(shared!.farIds).toEqual(["further", "far", "alsoFar"]);
    expect(shared!.spotsBefore).toBe(3);
    expect(shared!.maxMeters).toBeCloseTo(2224, 0);
});

test("the most moved far leads, however small the group, and no override is last", () => {
    expect(ids(group("plain", "unlocated", "alone", "alsoAlone", "another", "far"))).toEqual([
        ["far"],
        ["alone", "alsoAlone", "another"],
        ["plain", "unlocated"]
    ]);
});

test("a group that recorded nothing was not moved", () => {
    const [only] = group("alone", "alsoAlone");

    expect(only).toMatchObject({ farIds: [], spotsBefore: 0, maxMeters: undefined });
});

test("nothing to group", () => {
    expect(group()).toEqual([]);
});
