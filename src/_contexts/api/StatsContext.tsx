import { Accessor, createContext, ParentComponent, useContext } from "solid-js";
/*
   The library's own hook, not `_queryHooks`: both statistics screens read
   these inside a QueryBoundary, so a first read is meant to suspend and a
   failure to throw to it. Anything reading them outside one would hold the
   screen - see `_queryHooks.ts`.
*/
import { UseQueryResult, useQuery } from "@tanstack/solid-query";

import { useAuthContext } from "../AuthContext";
import { statsByYearQueryOptions, statsForYearQueryOptions } from "./_statsQueries";
import { YearStat } from "../../_models/YearStat";
import { CategoryStat } from "../../_models/CategoryStat";

// todo: these names kinda suck
export interface StatsService {
    statsByYearQuery: () => UseQueryResult<YearStat[], Error>;
    statsForYearQuery: (year: Accessor<number>) => UseQueryResult<CategoryStat[], Error>;
}

export const StatsContext = createContext<StatsService>();

export const StatsProvider: ParentComponent = props => {
    const [authContext, { getToken }] = useAuthContext();

    const statsByYearQuery = () =>
        useQuery(() => ({
            ...statsByYearQueryOptions(getToken),
            enabled: authContext.isLoggedIn
        }));

    const statsForYearQuery = (year: Accessor<number>) =>
        useQuery(() => ({
            ...statsForYearQueryOptions(getToken, year()),
            enabled: year() > 0 && authContext.isLoggedIn
        }));

    return (
        <StatsContext value={{ statsByYearQuery, statsForYearQuery }}>
            {props.children}
        </StatsContext>
    );
};

// Solid 2 throws ContextNotFoundError, naming the context, when no provider is above
export const useStatsContext = () => useContext(StatsContext);
