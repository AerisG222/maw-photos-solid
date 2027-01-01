import { Accessor, useContext } from "solid-js";
import { useMutation, useQueryClient } from "@tanstack/solid-query";

import { AuthContext } from "../AuthContext";
import { GetToken } from "./_configQueries";
import { useQuery } from "./_queryHooks";
import { queryKeys } from "./_queryKeys";
import { deleteApi, postApi, putBytes, queryApi, runWithAccessToken } from "./_shared";
import { uploadsQueryOptions } from "./_uploadQueries";
import {
    Upload,
    UploadCandidate,
    UploadMatch,
    UploadOverview,
    UploadProgress,
    isUnderWay
} from "../../_models/Upload";
import { askAgainIn } from "../../_models/utils/PreparationUtils";
import { Uuid } from "../../_models/Uuid";

export const useUploads = (enabled: Accessor<boolean>) => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => ({
        ...uploadsQueryOptions(getToken),
        enabled: enabled(),
        refetchInterval: query =>
            askAgainIn((query.state.data?.uploads ?? []).filter(isUnderWay).map(u => u.id))
    }));
};

export const useDiscardUploads = () => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: async (ids: readonly Uuid[]) => {
            for (const id of ids) {
                await runWithAccessToken(getToken, accessToken =>
                    deleteApi(accessToken, `uploads/${id}`)
                );
            }
        },
        // some may have gone before one failed
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.uploads.all() })
    }));
};

/*
   Something was made of what the reader sent to a category: it is in there, or waits for approval.
   The first also puts the category in the listings, which leave out those without any.
*/
export const useShowNewMedia = () => {
    const queryClient = useQueryClient();

    return (categoryId: Uuid) => {
        const shown = queryClient.getQueryData<unknown[]>(queryKeys.categories.media(categoryId));

        void queryClient.invalidateQueries({ queryKey: queryKeys.sharing.all() });
        void queryClient.invalidateQueries({
            queryKey: shown?.length
                ? queryKeys.categories.media(categoryId)
                : queryKeys.categories.all()
        });
    };
};

/*
   The calls sending a file takes. Plain functions rather than hooks, as sending goes on after
   the screen it was started from has gone: see _uploads/_queue. A token is asked for each time,
   since a large file can take longer than one lasts.
*/
export interface UploadApi {
    getOverview: () => Promise<UploadOverview>;
    get: (id: Uuid) => Promise<Upload>;
    find: (categoryId: Uuid, files: readonly UploadCandidate[]) => Promise<UploadMatch[]>;
    create: (categoryId: Uuid, file: UploadCandidate) => Promise<Upload>;
    append: (id: Uuid, offset: number, chunk: Blob, signal: AbortSignal) => Promise<UploadProgress>;
    copy: (id: Uuid, categoryId: Uuid) => Promise<Upload>;
    discard: (id: Uuid) => Promise<unknown>;
}

export const createUploadApi = (getToken: GetToken): UploadApi => {
    const ask = <T>(path: string) =>
        runWithAccessToken(getToken, accessToken => queryApi<T>(accessToken, path));
    const post = <T>(path: string, content: unknown) =>
        runWithAccessToken(
            getToken,
            async accessToken => (await (await postApi(accessToken, path, content)).json()) as T
        );

    return {
        getOverview: () => ask("uploads"),
        get: id => ask(`uploads/${id}`),
        find: (categoryId, files) => post("uploads/find", { categoryId, files }),
        create: (categoryId, file) =>
            post("uploads", {
                categoryId,
                fileName: file.name,
                fileSize: file.size,
                fileModified: file.modified
            }),
        append: (id, offset, chunk, signal) =>
            runWithAccessToken(
                getToken,
                async accessToken =>
                    (await (
                        await putBytes(
                            accessToken,
                            `uploads/${id}/content?offset=${offset}`,
                            chunk,
                            signal
                        )
                    ).json()) as UploadProgress
            ),
        copy: (id, categoryId) => post(`uploads/${id}/copy`, { categoryId }),
        discard: id =>
            runWithAccessToken(getToken, accessToken => deleteApi(accessToken, `uploads/${id}`))
    };
};
