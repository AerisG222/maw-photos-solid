import { Accessor, useContext } from "solid-js";

import { useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import { landmarkSummaryQueryOptions, mediaLandmarksQueryOptions } from "./_landmarkQueries";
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
