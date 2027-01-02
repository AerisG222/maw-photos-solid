import { Accessor, useContext } from "solid-js";
import { QueryClient, useMutation, useQueryClient } from "@tanstack/solid-query";

import { useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import {
    categorySharingQueryOptions,
    categorySubmissionsQueryOptions,
    groupMembersQueryOptions,
    invitationsQueryOptions,
    categoryOwnersQueryOptions,
    knownPeopleQueryOptions,
    linkPeopleQueryOptions,
    managedCategoriesQueryOptions,
    managedCategoryQueryOptions,
    ownGroupsQueryOptions,
    restrictableGroupsQueryOptions,
    shareLinksQueryOptions,
    submissionsQueryOptions,
    unfiledMediaQueryOptions
} from "./_sharingQueries";
import { queryKeys } from "./_queryKeys";
import {
    deleteApi,
    getSharedCategory,
    openViewOnlyLink,
    postApi,
    postOpenApi,
    putApi,
    queryApi,
    runWithAccessToken
} from "./_shared";
import { InvitationLink, InvitationPreview, ManagedCategory } from "../../_models/Sharing";
import { SharedAccess } from "../../_models/SharedCategory";
import { isWaitingFor } from "../../_models/Submission";
import {
    canCreateCategories,
    canEditCategories,
    canManageUsers,
    canShareCategories
} from "../../_models/AccountStatus";
import { Uuid } from "../../_models/Uuid";

const useToken = () => useContext(AuthContext)[1].getToken;

const always = () => true;

export const useManagedCategories = (enabled: Accessor<boolean> = always) => {
    const getToken = useToken();

    return useQuery(() => ({
        ...managedCategoriesQueryOptions(getToken),
        enabled: enabled()
    }));
};

export const useManagedCategory = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => managedCategoryQueryOptions(getToken, id()));
};

export const useCategorySharing = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => categorySharingQueryOptions(getToken, id()));
};

// the groups a category is shared with, which is who one of its photos can be kept to
export const useSharedGroups = (id: Accessor<Uuid>, enabled: Accessor<boolean>) => {
    const getToken = useToken();

    return useQuery(() => ({
        ...restrictableGroupsQueryOptions(getToken, id()),
        enabled: enabled()
    }));
};

// no id asks nothing, for a screen showing something other than one category
export const useCategorySubmissions = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const category = id();

        return { ...categorySubmissionsQueryOptions(getToken, category!), enabled: !!category };
    });
};

/*
   Whether the reader decides what is in a category: its owner, and admins. What it brings is
   offered beside what a permission does, as it comes from owning something instead.
*/
export const useRunsCategory = (id: Accessor<Uuid | undefined>) => {
    const submissions = useCategorySubmissions(id);

    return () => !!submissions.data?.canDecide;
};

/*
   Whether a permission lets the reader change one of the library's. It reaches nothing that
   somebody owns, and only the API knows which those are. An admin runs every one as it is.
*/
export const useEditsCategory = (id: Accessor<Uuid | undefined>) => {
    const [auth, { getToken }] = useContext(AuthContext);

    const category = useQuery(() => {
        const wanted = id();

        return {
            ...managedCategoryQueryOptions(getToken, wanted!),
            enabled:
                !!wanted && !auth.accountStatus?.isAdmin && canEditCategories(auth.accountStatus)
        };
    });

    return () => canEditCategories(auth.accountStatus) && !!category.data && !category.data.ownerId;
};

export const useSubmissions = (enabled: Accessor<boolean> = always) => {
    const getToken = useToken();

    return useQuery(() => ({ ...submissionsQueryOptions(getToken), enabled: enabled() }));
};

export const useUnfiledMedia = (enabled: Accessor<boolean> = always) => {
    const getToken = useToken();

    return useQuery(() => ({ ...unfiledMediaQueryOptions(getToken), enabled: enabled() }));
};

export const useOwnGroups = () => {
    const getToken = useToken();

    return useQuery(() => ownGroupsQueryOptions(getToken));
};

export const useGroupMembers = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => groupMembersQueryOptions(getToken, id()));
};

// who an admin can give a category to
export const useCategoryOwners = () => {
    const getToken = useToken();

    return useQuery(() => categoryOwnersQueryOptions(getToken));
};

export const useKnownPeople = () => {
    const getToken = useToken();

    return useQuery(() => knownPeopleQueryOptions(getToken));
};

export const useInvitations = () => {
    const getToken = useToken();

    return useQuery(() => invitationsQueryOptions(getToken));
};

/*
   Whether the Sharing area has anything in it for the reader, and how many photos wait for
   them to approve, which is done in the category they were added to. Asked on every screen, by the navigation - so not often, and nothing that the answer
   does not depend on. A failure counts as nothing.
*/
export const useSharingArea = () => {
    const [auth, { getToken }] = useContext(AuthContext);
    const status = () => auth.accountStatus;
    const staleTime = 5 * 60 * 1000;

    const isIn = () => auth.isLoggedIn && status()?.status === "active";
    const isUnknown = () => isIn() && !canCreateCategories(status());

    const submissions = useQuery(() => ({
        ...submissionsQueryOptions(getToken),
        enabled: isIn(),
        staleTime
    }));
    // owning one is enough, whatever became of the role it was made with
    const categories = useQuery(() => ({
        ...managedCategoriesQueryOptions(getToken),
        enabled: isUnknown(),
        staleTime
    }));
    const groups = useQuery(() => ({
        ...ownGroupsQueryOptions(getToken),
        enabled: isUnknown(),
        staleTime
    }));

    const isOwner = () => canCreateCategories(status()) || (categories.data?.length ?? 0) > 0;

    return {
        // has, or could have, something of their own to share
        isOwner,
        canInvite: () => isOwner() || canManageUsers(status()),
        // somebody who may share the library makes them for that
        canMakeLinks: () => isOwner() || canShareCategories(status()),
        isOffered: () =>
            isOwner() ||
            canManageUsers(status()) ||
            // photos they added to somebody else's
            !!submissions.data?.some(submission => submission.isYours) ||
            // somebody else's, which they can leave
            !!groups.data?.some(group => group.ownerId),
        waitingCount: () => submissions.data?.filter(s => isWaitingFor(s, status())).length ?? 0
    };
};

/*
   Asked again whether or not it worked, as in useAccessWrite. `changesListings` is for what
   the ordinary category listings show too.
*/
const useSharingWrite = <T, R>(
    write: (accessToken: string, req: T) => Promise<R>,
    {
        changesListings = false,
        onSaved
    }: {
        changesListings?: boolean;
        onSaved?: (queryClient: QueryClient, result: R) => void;
    } = {}
) => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: T) =>
            runWithAccessToken(getToken, accessToken => write(accessToken, req)),
        onSuccess: (result: R) => onSaved?.(queryClient, result),
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.sharing.all() });

            if (changesListings) {
                void queryClient.invalidateQueries({ queryKey: queryKeys.categories.all() });
                void queryClient.invalidateQueries({ queryKey: queryKeys.restrictions.all() });
            }
        }
    }));
};

const LISTINGS = { changesListings: true };

export interface CategoryDraft {
    name: string;
    // 2027-07-04
    effectiveDate: string;
}

/*
   A category as it is once saved, for its address: that follows its name and its date, and
   only the API works it out. It is saved whether or not this can be read, so a failure here is
   not one to report, or it would be made a second time.
*/
const readSaved = (accessToken: string, id: Uuid) =>
    queryApi<ManagedCategory>(accessToken, `categories/managed/${id}`).catch(() => undefined);

// so that its page is found at its address at once, before anything is asked again
const placeSaved = (queryClient: QueryClient, saved: ManagedCategory | undefined) => {
    if (saved) {
        queryClient.setQueryData(queryKeys.sharing.category(saved.id), saved);
        queryClient.setQueryData(queryKeys.categories.unlisted(saved.year, saved.slug), saved.id);
    }
};

export const useCreateCategory = () =>
    useSharingWrite(
        async (accessToken, req: CategoryDraft & { inLibrary: boolean }) => {
            const response = await postApi(accessToken, "categories", req);

            return readSaved(accessToken, (await response.json()) as Uuid);
        },
        { onSaved: placeSaved }
    );

export const useUpdateCategory = () =>
    useSharingWrite(
        async (accessToken, { id, ...draft }: CategoryDraft & { id: Uuid }) => {
            await putApi(accessToken, `categories/${id}`, draft);

            return readSaved(accessToken, id);
        },
        { ...LISTINGS, onSaved: placeSaved }
    );

// the whole list it should be shared with, those it already is included
export const useShareWithGroups = () =>
    useSharingWrite((accessToken, req: { id: Uuid; groups: Uuid[] }) =>
        putApi(accessToken, `categories/${req.id}/groups`, { groups: req.groups })
    );

export const useShareWithPerson = () =>
    useSharingWrite((accessToken, req: { id: Uuid; userId: Uuid; share: boolean }) => {
        const path = `categories/${req.id}/people/${req.userId}`;

        return req.share ? putApi(accessToken, path, undefined) : deleteApi(accessToken, path);
    });

// to the library, with no owner
export const useSetCategoryOwner = () =>
    useSharingWrite(
        (accessToken, req: { id: Uuid; ownerId: Uuid | null }) =>
            putApi(accessToken, `categories/${req.id}/owner`, { ownerId: req.ownerId }),
        LISTINGS
    );

export const useSetHideLocations = () =>
    useSharingWrite((accessToken, req: { id: Uuid; hide: boolean }) =>
        putApi(accessToken, `categories/${req.id}/hide-locations`, { hide: req.hide })
    );

export const useSetCanContribute = () =>
    useSharingWrite((accessToken, req: { id: Uuid; groupId: Uuid; canContribute: boolean }) =>
        putApi(accessToken, `categories/${req.id}/groups/${req.groupId}/can-contribute`, {
            canContribute: req.canContribute
        })
    );

export const useAskToShare = () =>
    useSharingWrite((accessToken, req: { id: Uuid; groupId: Uuid; ask: boolean }) => {
        const path = `categories/${req.id}/share-requests/${req.groupId}`;

        return req.ask ? putApi(accessToken, path, undefined) : deleteApi(accessToken, path);
    });

export const useAddToCategory = () =>
    useSharingWrite(
        (accessToken, req: { id: Uuid; mediaIds: Uuid[] }) =>
            postApi(accessToken, `categories/${req.id}/media`, { mediaIds: req.mediaIds }),
        LISTINGS
    );

// out of the category, or no longer waiting for it. The photos are kept
export const useRemoveFromCategory = () =>
    useSharingWrite(
        (accessToken, req: { id: Uuid; mediaIds: Uuid[] }) =>
            postApi(accessToken, `categories/${req.id}/media/remove`, { mediaIds: req.mediaIds }),
        LISTINGS
    );

// with everything about them: comments, favorites, people
export const useMoveToCategory = () =>
    useSharingWrite(
        (accessToken, req: { id: Uuid; mediaIds: Uuid[]; categoryId: Uuid }) =>
            postApi(accessToken, `categories/${req.id}/media/move`, {
                mediaIds: req.mediaIds,
                categoryId: req.categoryId
            }),
        LISTINGS
    );

// for everybody who sees the category, or with `groups` only those
export const useApproveSubmissions = () =>
    useSharingWrite(
        (accessToken, req: { id: Uuid; mediaIds: Uuid[]; groups?: Uuid[] }) =>
            postApi(accessToken, `categories/${req.id}/submissions/approve`, {
                mediaIds: req.mediaIds,
                groups: req.groups
            }),
        LISTINGS
    );

export const useDeclineSubmissions = () =>
    useSharingWrite((accessToken, req: { id: Uuid; mediaIds: Uuid[]; reason?: string }) =>
        postApi(accessToken, `categories/${req.id}/submissions/decline`, {
            mediaIds: req.mediaIds,
            reason: req.reason
        })
    );

// a new one when it has no id
export const useSaveOwnGroup = () =>
    useSharingWrite((accessToken, { id, name }: { id?: Uuid | undefined; name: string }) =>
        id
            ? putApi(accessToken, `groups/${id}`, { name })
            : postApi(accessToken, "groups", { name })
    );

export const useDeleteOwnGroup = () =>
    useSharingWrite((accessToken, id: Uuid) => deleteApi(accessToken, `groups/${id}`));

export const useAddMember = () =>
    useSharingWrite((accessToken, req: { groupId: Uuid; userId: Uuid }) =>
        putApi(accessToken, `groups/${req.groupId}/members/${req.userId}`, undefined)
    );

// somebody out of a group of the reader's, or the reader out of anybody's
export const useRemoveMember = () =>
    useSharingWrite(
        (accessToken, req: { groupId: Uuid; userId: Uuid }) =>
            deleteApi(accessToken, `groups/${req.groupId}/members/${req.userId}`),
        LISTINGS
    );

export const useInvite = () =>
    useSharingWrite(async (accessToken, req: { groupId?: Uuid; email?: string }) => {
        const response = await postApi(accessToken, "invitations", req);

        return (await response.json()) as InvitationLink;
    });

export const useRevokeInvitation = () =>
    useSharingWrite((accessToken, id: Uuid) => deleteApi(accessToken, `invitations/${id}`));

export const useShareLinks = (categoryId: Accessor<Uuid | undefined> = () => undefined) => {
    const getToken = useToken();

    return useQuery(() => shareLinksQueryOptions(getToken, categoryId()));
};

interface ShareLinkDraft {
    label: string | null;
    // null for no end
    expires: string | null;
    canJoin: boolean;
}

export const useCreateShareLink = () =>
    useSharingWrite((accessToken, req: ShareLinkDraft & { categoryId: Uuid }) =>
        postApi(accessToken, "share-links", req)
    );

export const useUpdateShareLink = () =>
    useSharingWrite((accessToken, { id, ...draft }: ShareLinkDraft & { id: Uuid }) =>
        putApi(accessToken, `share-links/${id}`, draft)
    );

// for good
export const useTurnOffShareLink = () =>
    useSharingWrite((accessToken, req: { id: Uuid; removeJoined: boolean }) =>
        deleteApi(
            accessToken,
            `share-links/${req.id}${req.removeJoined ? "?removeJoined=true" : ""}`
        )
    );

export const useLinkPeople = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => linkPeopleQueryOptions(getToken, id()));
};

/*
   Somebody who has a category by themselves, into a group it is shared with, so that they are
   looked after with the rest of it. In that order, so a failure in between leaves them with both
   and not with neither.
*/
export const useMoveToGroup = () =>
    useSharingWrite(async (accessToken, req: { categoryId: Uuid; userId: Uuid; groupId: Uuid }) => {
        await putApi(accessToken, `groups/${req.groupId}/members/${req.userId}`, undefined);
        await deleteApi(accessToken, `categories/${req.categoryId}/people/${req.userId}`);
    });

// asked before signing in, so there is no token to send
export const useInvitationPreview = (token: string | undefined, enabled: () => boolean) =>
    useQuery(() => ({
        queryKey: queryKeys.auth.invitation(token),
        queryFn: async () => {
            const response = await postOpenApi("invitations/preview", { token });

            return (await response.json()) as InvitationPreview;
        },
        enabled: !!token && enabled()
    }));

// afterwards there is more for the reader to see, if not somebody new for them to be
const useComingIn = (path: string) => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (token: string) =>
            runWithAccessToken(getToken, accessToken => postApi(accessToken, path, { token })),
        onSuccess: () =>
            queryClient.invalidateQueries({
                // it has been used, so asking again would be told that it no longer works
                predicate: query => query.queryKey[1] !== "invitation"
            })
    }));
};

export const useAcceptInvitation = () => useComingIn("invitations/accept");

// as whoever has the link, which is before signing in
export const useKeepAccessPreview = (token: string | undefined) =>
    useQuery(() => ({
        queryKey: queryKeys.auth.keepAccess(token),
        queryFn: async () => getSharedCategory((await openViewOnlyLink(token!)).id),
        enabled: !!token
    }));

// whether whoever is signed in has it already, so has nothing to keep
export const useLinkAccess = (token: string | undefined, enabled: Accessor<boolean>) => {
    const getToken = useToken();

    return useQuery(() => ({
        queryKey: queryKeys.auth.linkAccess(token),
        queryFn: () =>
            runWithAccessToken(getToken, async accessToken => {
                const response = await postApi(accessToken, "share-links/access", { token });

                return (await response.json()) as SharedAccess;
            }),
        enabled: !!token && enabled()
    }));
};

export const useKeepAccess = () => useComingIn("share-links/join");
