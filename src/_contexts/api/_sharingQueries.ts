import { queryOptions } from "@tanstack/solid-query";

import { queryApi, runWithAccessToken } from "./_shared";
import { queryKeys } from "./_queryKeys";
import { GetToken } from "./_configQueries";
import {
    CategorySharing,
    GroupMember,
    Invitation,
    KnownPerson,
    ManagedCategory,
    OwnGroup
} from "../../_models/Sharing";
import {
    CategorySubmissions,
    SubmissionDto,
    UnfiledMedia,
    mapSubmission
} from "../../_models/Submission";
import { ShareLink } from "../../_models/ShareLink";
import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";

// what people own and share, for the hooks and the route loaders - see _statsQueries

const ask = <T>(getToken: GetToken, path: string) =>
    runWithAccessToken(getToken, accessToken => queryApi<T>(accessToken, path));

export const managedCategoriesQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.categories(),
        queryFn: () => ask<ManagedCategory[]>(getToken, "categories/managed")
    });

export const managedCategoryQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.category(id),
        queryFn: () => ask<ManagedCategory>(getToken, `categories/managed/${id}`)
    });

export const categorySharingQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.audience(id),
        queryFn: () => ask<CategorySharing>(getToken, `categories/${id}/sharing`)
    });

/*
   What an owner picks from to restrict a photo. `GET /groups` is for those who share the
   library, and refuses everybody else.
*/
export const restrictableGroupsQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.restrictable(id),
        queryFn: async (): Promise<Group[]> =>
            (await ask<CategorySharing>(getToken, `categories/${id}/sharing`)).groups
                .filter(group => group.isShared && !group.isAdmin)
                .map(({ id, name, ownerId }) => ({ id, name, ownerId }))
    });

export const categorySubmissionsQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.waiting(id),
        queryFn: async (): Promise<CategorySubmissions> => {
            const answer = await ask<
                Omit<CategorySubmissions, "submissions"> & { submissions: SubmissionDto[] }
            >(getToken, `categories/${id}/submissions`);

            return { ...answer, submissions: answer.submissions.map(mapSubmission) };
        },
        staleTime: 5 * 60 * 1000
    });

export const submissionsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.submissions(),
        queryFn: async () =>
            (await ask<SubmissionDto[]>(getToken, "submissions")).map(mapSubmission)
    });

export const unfiledMediaQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.unfiled(),
        queryFn: () => ask<UnfiledMedia[]>(getToken, "submissions/unfiled")
    });

export const ownGroupsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.groups(),
        queryFn: () => ask<OwnGroup[]>(getToken, "groups/mine")
    });

export const groupMembersQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.members(id),
        queryFn: () => ask<GroupMember[]>(getToken, `groups/${id}/members`)
    });

export const knownPeopleQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.people(),
        queryFn: () => ask<KnownPerson[]>(getToken, "groups/people")
    });

export const categoryOwnersQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.owners(),
        queryFn: () => ask<Pick<KnownPerson, "id" | "name">[]>(getToken, "categories/owners")
    });

export const invitationsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.sharing.invitations(),
        queryFn: () => ask<Invitation[]>(getToken, "invitations")
    });

// to one category, or to every one the reader may share
export const shareLinksQueryOptions = (getToken: GetToken, categoryId?: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.links(categoryId),
        queryFn: () =>
            ask<ShareLink[]>(
                getToken,
                categoryId ? `share-links?categoryId=${categoryId}` : "share-links"
            )
    });

export const linkPeopleQueryOptions = (getToken: GetToken, id: Uuid) =>
    queryOptions({
        queryKey: queryKeys.sharing.linkPeople(id),
        queryFn: () => ask<GroupMember[]>(getToken, `share-links/${id}/people`)
    });
