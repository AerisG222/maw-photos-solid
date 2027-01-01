import { useContext } from "solid-js";
// the library's own hook, as in `stats.ts`: read under a QueryBoundary
import { useMutation, useQuery, useQueryClient } from "@tanstack/solid-query";

import { AuthContext } from "../AuthContext";
import { processingStatusQueryOptions } from "./_processingQueries";
import { queryKeys } from "./_queryKeys";
import { postApi, runWithAccessToken } from "./_shared";
import { Uuid } from "../../_models/Uuid";

// watched while it goes on; refused to anyone but an admin
export const useProcessingStatus = () => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => ({
        ...processingStatusQueryOptions(getToken),
        refetchInterval: 10 * 1000
    }));
};

// what failed, or all of it when not told which
export const useRetryProcessing = () => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (taskIds: readonly Uuid[] | undefined) =>
            runWithAccessToken(getToken, accessToken =>
                postApi(accessToken, "processing/retry", { taskIds: taskIds ?? null })
            ),
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.processing.status() });
            void queryClient.invalidateQueries({ queryKey: queryKeys.uploads.all() });
        }
    }));
};
