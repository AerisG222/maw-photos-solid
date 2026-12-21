import { queryOptions } from "@tanstack/solid-query";

import { queryApi, runWithAccessToken } from "./_shared";
import { queryKeys } from "./_queryKeys";
import { GetToken } from "./_configQueries";
import { LandmarkSummary, MediaLandmark } from "../../_models/Landmark";
import { Uuid } from "../../_models/Uuid";

/*
   The query definitions for landmarks, shared by the hooks and by the Where
   card's prefetch of the photographs either side.
*/

export const fetchMediaLandmarks = async (getToken: GetToken, mediaId: Uuid) =>
    runWithAccessToken(getToken, accessToken =>
        queryApi<MediaLandmark[]>(accessToken, `media/${mediaId}/landmarks`)
    );

export const fetchLandmarkSummary = async (getToken: GetToken, id: string) =>
    runWithAccessToken(getToken, accessToken =>
        queryApi<LandmarkSummary>(accessToken, `landmarks/${encodeURIComponent(id)}/summary`)
    );

// like the places, these move only when the photograph does, and that refetches them
export const mediaLandmarksQueryOptions = (getToken: GetToken, mediaId: Uuid) =>
    queryOptions({
        queryKey: queryKeys.media.landmarks(mediaId),
        queryFn: () => fetchMediaLandmarks(getToken, mediaId),
        staleTime: 5 * 60 * 1000
    });

// an encyclopedia's overview, which the API already holds for a week
export const landmarkSummaryQueryOptions = (getToken: GetToken, id: string) =>
    queryOptions({
        queryKey: queryKeys.landmarks.summary(id),
        queryFn: () => fetchLandmarkSummary(getToken, id),
        staleTime: 60 * 60 * 1000
    });
