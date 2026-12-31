import { queryOptions } from "@tanstack/solid-query";

import { GetToken } from "./_configQueries";
import { queryKeys } from "./_queryKeys";
import { queryApi, runWithAccessToken } from "./_shared";
import { UploadOverview } from "../../_models/Upload";

export const uploadsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.uploads.all(),
        queryFn: () =>
            runWithAccessToken(getToken, accessToken =>
                queryApi<UploadOverview>(accessToken, "uploads")
            )
    });
