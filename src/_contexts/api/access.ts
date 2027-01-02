import { Accessor, useContext } from "solid-js";
import { useMutation, useQueryClient } from "@tanstack/solid-query";

import { useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import {
    accessGroupsQueryOptions,
    accessUsersQueryOptions,
    pendingSignInsQueryOptions,
    permissionsQueryOptions,
    rolesQueryOptions,
    shareRequestsQueryOptions,
    userHistoryQueryOptions
} from "./_accessQueries";
import { queryKeys } from "./_queryKeys";
import { deleteApi, postApi, putApi, runWithAccessToken } from "./_shared";
import { AccessDraft, SignInLink } from "../../_models/Access";
import { canManageUsers } from "../../_models/AccountStatus";
import { Uuid } from "../../_models/Uuid";

const useToken = () => useContext(AuthContext)[1].getToken;

export const useAccessUsers = () => {
    const getToken = useToken();

    return useQuery(() => accessUsersQueryOptions(getToken));
};

export const usePendingSignIns = () => {
    const getToken = useToken();

    return useQuery(() => pendingSignInsQueryOptions(getToken));
};

/*
   How many people are waiting to be let in, and categories to be shared, for the navigation - so asked on every
   screen, but only for somebody who could do something about it. Nothing until
   it is known, and nothing if it cannot be.
*/
export const usePendingCount = () => {
    const [auth, { getToken }] = useContext(AuthContext);

    const pending = useQuery(() => ({
        ...pendingSignInsQueryOptions(getToken),
        enabled: canManageUsers(auth.accountStatus),
        staleTime: 5 * 60 * 1000
    }));

    const requests = useQuery(() => ({
        ...shareRequestsQueryOptions(getToken),
        enabled: canManageUsers(auth.accountStatus),
        staleTime: 5 * 60 * 1000
    }));

    return () =>
        (pending.data?.filter(p => !p.rejectedAt).length ?? 0) + (requests.data?.length ?? 0);
};

export const useShareRequests = () => {
    const getToken = useToken();

    return useQuery(() => shareRequestsQueryOptions(getToken));
};

export const useAccessGroups = (enabled: Accessor<boolean> = () => true) => {
    const getToken = useToken();

    return useQuery(() => ({ ...accessGroupsQueryOptions(getToken), enabled: enabled() }));
};

export const useRoles = () => {
    const getToken = useToken();

    return useQuery(() => rolesQueryOptions(getToken));
};

export const usePermissions = () => {
    const getToken = useToken();

    return useQuery(() => permissionsQueryOptions(getToken));
};

export const useUserHistory = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => userHistoryQueryOptions(getToken, id()));
};

/*
   Asked again whether or not it worked. A refusal is often because somebody
   else got there first, and then what is on screen is what misled them; and
   saving a user is two requests, of which the first may have been saved.
*/
const useAccessWrite = <T, R>(write: (accessToken: string, req: T) => Promise<R>) => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: T) =>
            runWithAccessToken(getToken, accessToken => write(accessToken, req)),
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.access.all() });
            // the photos' own list of groups, which has their names
            void queryClient.invalidateQueries({ queryKey: queryKeys.groups.all() });
            // who may be given a category goes by their roles
            void queryClient.invalidateQueries({ queryKey: queryKeys.sharing.owners() });
        }
    }));
};

export const useApproveSignIn = () =>
    useAccessWrite((accessToken, req: AccessDraft & { externalId: string }) =>
        postApi(accessToken, "access/pending/approve", req)
    );

// answers with the id of the new user, who then needs a link to get in
export const useCreateUser = () =>
    useAccessWrite(async (accessToken, req: AccessDraft & { name: string; email: string }) => {
        const response = await postApi(accessToken, "access/users", req);

        return (await response.json()) as Uuid;
    });

// the link is in this answer and nowhere else
export const useCreateSignInLink = () =>
    useAccessWrite(async (accessToken, id: Uuid) => {
        const response = await postApi(accessToken, `access/users/${id}/sign-in-link`, undefined);

        return (await response.json()) as SignInLink;
    });

export const useRemoveSignIn = () =>
    useAccessWrite((accessToken, req: { id: Uuid; externalId: string }) =>
        postApi(accessToken, `access/users/${req.id}/sign-ins/remove`, {
            externalId: req.externalId
        })
    );

export const useAttachSignIn = () =>
    useAccessWrite((accessToken, req: { externalId: string; userId: Uuid }) =>
        postApi(accessToken, "access/pending/attach", req)
    );

export const useRejectSignIn = () =>
    useAccessWrite((accessToken, externalId: string) =>
        postApi(accessToken, "access/pending/reject", { externalId })
    );

// roles first: the admin role brings a group with it - see `changesToSave`
export const useSaveUserAccess = () =>
    useAccessWrite(async (accessToken, req: { id: Uuid; changes: Partial<AccessDraft> }) => {
        const { groups, roles } = req.changes;

        if (roles) {
            await putApi(accessToken, `access/users/${req.id}/roles`, { roles });
        }

        if (groups) {
            await putApi(accessToken, `access/users/${req.id}/groups`, { groups });
        }
    });

export const useDecideShareRequest = () =>
    useAccessWrite((accessToken, req: { categoryId: Uuid; groupId: Uuid; approve: boolean }) =>
        putApi(accessToken, `access/share-requests/${req.categoryId}/${req.groupId}`, {
            approve: req.approve
        })
    );

export const useSetUserDisabled = () =>
    useAccessWrite((accessToken, req: { id: Uuid; disabled: boolean }) =>
        postApi(
            accessToken,
            `access/users/${req.id}/${req.disabled ? "disable" : "enable"}`,
            undefined
        )
    );

// a new one when it has no id
export const useSaveGroup = () =>
    useAccessWrite((accessToken, { id, name }: { id?: Uuid | undefined; name: string }) =>
        id
            ? putApi(accessToken, `access/groups/${id}`, { name })
            : postApi(accessToken, "access/groups", { name })
    );

export const useDeleteGroup = () =>
    useAccessWrite((accessToken, id: Uuid) => deleteApi(accessToken, `access/groups/${id}`));

export interface SaveRoleRequest {
    id?: Uuid | undefined;
    name: string;
    description: string;
    permissions: string[];
}

export const useSaveRole = () =>
    useAccessWrite((accessToken, { id, ...role }: SaveRoleRequest) =>
        id
            ? putApi(accessToken, `access/roles/${id}`, role)
            : postApi(accessToken, "access/roles", role)
    );

export const useDeleteRole = () =>
    useAccessWrite((accessToken, id: Uuid) => deleteApi(accessToken, `access/roles/${id}`));
