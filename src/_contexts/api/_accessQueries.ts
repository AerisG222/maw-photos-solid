import { queryOptions } from "@tanstack/solid-query";

import { queryApi, runWithAccessToken } from "./_shared";
import { queryKeys } from "./_queryKeys";
import { GetToken } from "./_configQueries";
import {
    AccessGroup,
    AccessUser,
    AuditEvent,
    PendingSignIn,
    Permission,
    Role
} from "../../_models/Access";
import { ShareRequest } from "../../_models/Sharing";
import { SearchResults } from "../../_models/SearchResults";
import { Uuid } from "../../_models/Uuid";

/*
   The query definitions for managing users, shared by the hooks and by the
   admin area's route loaders - see _statsQueries.
*/

const ask = <T>(getToken: GetToken, path: string) =>
    runWithAccessToken(getToken, accessToken => queryApi<T>(accessToken, `access/${path}`));

export const accessUsersQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.users(),
        queryFn: () => ask<AccessUser[]>(getToken, "users")
    });

export const pendingSignInsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.pending(),
        queryFn: () => ask<PendingSignIn[]>(getToken, "pending")
    });

export const accessGroupsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.groups(),
        queryFn: () => ask<AccessGroup[]>(getToken, "groups")
    });

export const rolesQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.roles(),
        queryFn: () => ask<Role[]>(getToken, "roles")
    });

export const shareRequestsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.shareRequests(),
        queryFn: async () =>
            (await ask<Omit<ShareRequest, "id">[]>(getToken, "share-requests")).map(request => ({
                ...request,
                id: `${request.categoryId}/${request.groupId}`
            }))
    });

// a fixed list, which only a release of the API changes
export const permissionsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.access.permissions(),
        queryFn: () => ask<Permission[]>(getToken, "permissions"),
        staleTime: 15 * 60 * 1000
    });

// the latest page of it, which is what somebody looking at one user is after
export const userHistoryQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.access.history(id),
        queryFn: async () =>
            (await ask<SearchResults<AuditEvent>>(getToken, `audit?subject=${id}`)).results
    });
