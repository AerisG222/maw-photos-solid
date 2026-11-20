import { Accessor, useContext } from "solid-js";
/*
   The library's own hook, not `_queryHooks`: both statistics screens read
   these inside a QueryBoundary, so a first read is meant to suspend and a
   failure to throw to it. Anything reading them outside one would hold the
   screen - see `_queryHooks.ts`.
*/
import { useQuery } from "@tanstack/solid-query";

import { AuthContext } from "../AuthContext";
import { statsByYearQueryOptions, statsForYearQueryOptions } from "./_statsQueries";

// media and categories counted for each year
export const useStatsByYear = () => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => statsByYearQueryOptions(getToken));
};

// the same, for each category of one year
export const useStatsForYear = (year: Accessor<number>) => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => {
        const y = year();

        return { ...statsForYearQueryOptions(getToken, y), enabled: y > 0 };
    });
};
