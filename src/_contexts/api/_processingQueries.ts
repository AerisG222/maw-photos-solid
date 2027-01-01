import { queryOptions } from "@tanstack/solid-query";

import { GetToken } from "./_configQueries";
import { queryKeys } from "./_queryKeys";
import { queryApi, runWithAccessToken } from "./_shared";
import { ProcessingStatus } from "../../_models/ProcessingStatus";

export const processingStatusQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.processing.status(),
        queryFn: () =>
            runWithAccessToken(getToken, accessToken =>
                queryApi<ProcessingStatus>(accessToken, "processing")
            ),
        staleTime: 5 * 1000
    });
