import { useContext } from "solid-js";
import { useMutation, useQueryClient } from "@tanstack/solid-query";

import { useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import { queryKeys } from "./_queryKeys";
import { postApi, queryApi, runWithAccessToken } from "./_shared";
import { OwnSignIn } from "../../_models/Access";
import { SignInToken } from "../../auth/signInToken";

// the reader's own ways to sign in. Asked on every screen, for SignInNotice, so not often
export const useOwnSignIns = () => {
    const [auth, { getToken }] = useContext(AuthContext);

    return useQuery(() => ({
        queryKey: queryKeys.auth.signIns(),
        queryFn: () =>
            runWithAccessToken(getToken, accessToken =>
                queryApi<OwnSignIn[]>(accessToken, "auth/sign-ins")
            ),
        // no rows for somebody who has not been let in
        enabled: auth.isLoggedIn,
        staleTime: 15 * 60 * 1000
    }));
};

const useSignInWrite = <T>(path: string) => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: T) =>
            runWithAccessToken(getToken, accessToken =>
                postApi(accessToken, `auth/sign-ins/${path}`, req)
            ),
        // whether or not it worked, as what is shown may be why it did not
        onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.auth.signIns() })
    }));
};

export const useConfirmSignIn = () => useSignInWrite<{ externalId: string }>("confirm");

export const useRemoveOwnSignIn = () => useSignInWrite<{ externalId: string }>("remove");

// answers with the code. Takes having signed in again just before
export const useStartAddingSignIn = () => {
    const [, { getToken, getIdToken }] = useContext(AuthContext);

    return useMutation(() => ({
        mutationFn: async () => {
            const idToken = await getIdToken();

            return runWithAccessToken(getToken, async accessToken => {
                const response = await postApi(accessToken, "auth/sign-ins/start", { idToken });

                return (await response.json()) as string;
            });
        }
    }));
};

// the name of whose account a link or code adds a sign-in to
export const useSignInTokenOwner = (token: SignInToken | undefined, enabled: () => boolean) => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => ({
        queryKey: queryKeys.auth.signInToken(token?.token),
        queryFn: () =>
            runWithAccessToken(getToken, async accessToken => {
                const response = await postApi(accessToken, "auth/sign-ins/preview", token);

                return (await response.json()) as string;
            }),
        enabled: !!token && enabled()
    }));
};

// afterwards the reader is somebody else as far as the API is concerned, so everything is asked anew
export const useCompleteSignIn = () => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (token: SignInToken) =>
            runWithAccessToken(getToken, accessToken =>
                postApi(accessToken, "auth/sign-ins/complete", token)
            ),
        onSuccess: () => queryClient.invalidateQueries()
    }));
};
