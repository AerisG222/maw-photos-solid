import { Accessor, useContext } from "solid-js";
import { QueryClient, useMutation, useQueryClient } from "@tanstack/solid-query";
import { useInfiniteQuery, useQuery } from "./_queryHooks";

import { AuthContext } from "../AuthContext";
import { queryKeys } from "./_queryKeys";
import { deleteApi, postApi, putApi, runWithAccessToken } from "./_shared";
import { Clan, ClanDto, mapClan } from "../../_models/Clan";
import { PersonMediaFilter } from "./_peopleQueries";
import {
    clanCategoriesQueryOptions,
    clanMediaQueryOptions,
    clansQueryOptions
} from "./_clansQueries";
import {
    CreateClanRequest,
    RenameClanRequest,
    SetClanPersonsRequest
} from "../../_models/ClanRequest";
import { Uuid } from "../../_models/Uuid";
import { MediaTypeFilter } from "../../_models/MediaFilters";

export const useClans = () => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => clansQueryOptions(getToken));
};

export const useClanMedia = (
    id: Accessor<Uuid | undefined>,
    filter: Accessor<PersonMediaFilter>
) => {
    const [, { getToken }] = useContext(AuthContext);

    return useInfiniteQuery(() => {
        const clan = id();

        return { ...clanMediaQueryOptions(getToken, clan!, filter()), enabled: !!clan };
    });
};

export const useClanCategories = (
    id: Accessor<Uuid | undefined>,
    favoritesOnly: Accessor<boolean>,
    mediaType: Accessor<MediaTypeFilter | undefined> = () => undefined
) => {
    const [, { getToken }] = useContext(AuthContext);

    return useInfiniteQuery(() => {
        const clan = id();

        return {
            ...clanCategoriesQueryOptions(getToken, clan!, favoritesOnly(), mediaType()),
            enabled: !!clan
        };
    });
};

// create, rename and membership all answer with the clan as it now stands
const readClan = async (response: Response) => mapClan((await response.json()) as ClanDto);

/*
   Every write answers with the clan as it now stands, so the list is updated
   from that answer rather than refetched.

   This used to invalidate and await the refetch. An `onSuccess` that returns
   a promise holds the mutation open until it resolves, so a save that had
   already succeeded still sat there for a second round trip before the
   dialog would close - the work was done, the screen just had not been told.

   The API orders clans by name, so the same rule is applied here and a
   renamed clan lands where a refetch would have put it. Postgres and
   `localeCompare` can disagree on the exotic edges of that ordering; the
   next natural refetch settles any such difference.
*/
const upsertClan = (queryClient: QueryClient, clan: Clan) =>
    queryClient.setQueryData<Clan[]>(queryKeys.clans.all(), prev =>
        prev
            ? [...prev.filter(existing => existing.id !== clan.id), clan].sort((a, b) =>
                  a.name.localeCompare(b.name)
              )
            : // nothing cached yet means the list is still on its way, and it
              // will arrive holding this clan already
              prev
    );

// a write that answers with the clan, folded into the cached list
const useClanWrite = <T>(write: (accessToken: string, req: T) => Promise<Response>) => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: T) =>
            runWithAccessToken(getToken, async accessToken =>
                readClan(await write(accessToken, req))
            ),
        onSuccess: (clan: Clan) => upsertClan(queryClient, clan)
    }));
};

export const useCreateClan = () =>
    useClanWrite((accessToken, req: CreateClanRequest) =>
        postApi(accessToken, "clans", { name: req.name, personIds: req.personIds })
    );

/*
   Membership is deliberately omitted on a rename. The API reads a missing
   list as "leave it alone", so a rename cannot race an edit made elsewhere
   into emptying the clan.
*/
export const useRenameClan = () =>
    useClanWrite((accessToken, req: RenameClanRequest) =>
        putApi(accessToken, `clans/${req.id}`, { name: req.name })
    );

export const useSetClanPersons = () =>
    useClanWrite((accessToken, req: SetClanPersonsRequest) =>
        putApi(accessToken, `clans/${req.id}/persons`, { personIds: req.personIds })
    );

export const useDeleteClan = () => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (id: Uuid) =>
            runWithAccessToken(getToken, accessToken => deleteApi(accessToken, `clans/${id}`)),
        onSuccess: (_response: Response, id: Uuid) =>
            queryClient.setQueryData<Clan[]>(queryKeys.clans.all(), prev =>
                prev?.filter(existing => existing.id !== id)
            )
    }));
};
