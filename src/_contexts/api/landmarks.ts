import { Accessor, useContext } from "solid-js";
import { useMutation, useQueryClient } from "@tanstack/solid-query";

import { useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import {
    landmarkSummaryQueryOptions,
    landmarkTypesQueryOptions,
    mediaLandmarksQueryOptions
} from "./_landmarkQueries";
import { queryKeyMatches, queryKeys } from "./_queryKeys";
import { putApi, runWithAccessToken } from "./_shared";
import { Uuid } from "../../_models/Uuid";

const useToken = () => useContext(AuthContext)[1].getToken;

export const useMediaLandmarks = (mediaId: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const media = mediaId();

        return { ...mediaLandmarksQueryOptions(getToken, media!), enabled: !!media };
    });
};

// asked for only once a reader opens the landmark - most never do
export const useLandmarkSummary = (id: Accessor<string | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const landmark = id();

        return { ...landmarkSummaryQueryOptions(getToken, landmark!), enabled: !!landmark };
    });
};

export const useLandmarkTypes = () => {
    const getToken = useToken();

    return useQuery(() => landmarkTypesQueryOptions(getToken));
};

export interface SetLandmarkTypeHiddenRequest {
    id: string;
    // null hands the type back to the built-in deny list
    hidden: boolean | null;
}

/*
   Hide or show one landmark type. Every photograph's list of what is nearby
   may change with it, so all of those are dropped along with the type list.
*/
export const useSetLandmarkTypeHidden = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: SetLandmarkTypeHiddenRequest) =>
            runWithAccessToken(getToken, accessToken =>
                putApi(accessToken, `landmarks/types/${encodeURIComponent(req.id)}`, {
                    hidden: req.hidden
                })
            ),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: queryKeys.landmarks.types(),
                refetchType: "all"
            });
            void queryClient.invalidateQueries({
                predicate: query => queryKeyMatches.mediaLandmarks(query.queryKey)
            });
        }
    }));
};
