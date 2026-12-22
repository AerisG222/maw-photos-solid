import { afterEach, describe, expect, test, vi } from "vitest";

import { Uuid } from "../../_models/Uuid";
import { answering, failure } from "../../_testing/api";
import { fetchGps } from "./_mediaQueries";

const getToken = () => Promise.resolve("token");
const id = "a" as Uuid;

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("where a photo was taken", () => {
    test("is nowhere when the api has no location for it", async () => {
        answering(() => failure(404));

        await expect(fetchGps(getToken, id)).resolves.toEqual({ mediaId: id });
    });

    test("is not nowhere when the api could not say", async () => {
        answering(() => failure(500));

        await expect(fetchGps(getToken, id)).rejects.toMatchObject({ status: 500 });
    });
});
