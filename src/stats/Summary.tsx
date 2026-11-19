import { Component, createMemo } from "solid-js";
import { getRouteApi } from "@tanstack/solid-router";

import { useStatsContext } from "../_contexts/api/StatsContext";
import { YearStat } from "../_models/YearStat";
import { MediaTypeStat } from "../_models/MediaTypeStat";
import { formatForMode, statbarMediaCountTitle } from "./_funcs";
import { StatsSearch } from "./_search";

import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";
import StatBar from "./components/StatBar";
import StatLayout from "./components/StatLayout";
import Treemap from "./components/Treemap";
import AsyncBoundary from "../_components/state/AsyncBoundary";
import SkeletonChart from "../_components/state/SkeletonChart";
import Header from "./components/Header";
import { statsSummaryRoute, statsYearRoute } from "./_routeTree";

const ViewCombined: Component = () => {
    const route = getRouteApi("/stats/summary");
    const search = route.useSearch();
    const navigate = route.useNavigate();
    const { statsByYearQuery } = useStatsContext();

    const searchType = () => search().type;
    const searchMode = () => search().mode;

    const changeSearch = (change: Partial<StatsSearch>) =>
        void navigate({ to: statsSummaryRoute.to, search: { ...search(), ...change } });

    const stats = statsByYearQuery();

    const sumCategoryCount = (stat: YearStat) => stat.categoryCount;

    const sumMediaCount = (stat: YearStat, mediaType: string | undefined) =>
        aggregateMedia(stat, mediaType, typedStat => typedStat.mediaCount);

    const sumMediaSize = (stat: YearStat, mediaType: string | undefined) =>
        aggregateMedia(stat, mediaType, typedStat => typedStat.fileSize);

    const sumMediaDuration = (stat: YearStat, mediaType: string | undefined) =>
        aggregateMedia(stat, mediaType, typedStat => typedStat.duration);

    const aggregateMedia = (
        stat: YearStat,
        mediaType: string | undefined,
        getValue: (typeStat: MediaTypeStat) => number
    ) => {
        let value = 0;

        for (const typeStat of stat.mediaTypeStats) {
            if (
                mediaType === "all" ||
                mediaType === undefined ||
                mediaType === typeStat.mediaType
            ) {
                value += getValue(typeStat);
            }
        }

        return value;
    };

    const getSumForYear = (stat: YearStat) => {
        switch (searchMode()) {
            case "category-count":
                return sumCategoryCount(stat);
            case "count":
                return sumMediaCount(stat, searchType());
            case "size":
                return sumMediaSize(stat, searchType());
            case "duration":
                return sumMediaDuration(stat, searchType());
        }

        return undefined;
    };

    // a memo, as Year's is: the chart redraws on every new array it is handed
    const treeData = createMemo(() => {
        if (stats.isSuccess && stats.data) {
            const res = [];

            for (const stat of stats.data) {
                res.push({ name: stat.year?.toString(), value: getSumForYear(stat) });
            }

            return res;
        }

        return [];
    });

    const statbarData = createMemo(() => {
        let yearCount = 0;
        let categoryCount = 0;
        let mediaCount = 0;
        let mediaSize = 0;
        let duration = 0;

        if (stats.isSuccess && stats.data) {
            yearCount = stats.data.length;

            for (const stat of stats.data) {
                categoryCount += stat.categoryCount;

                for (const mediaTypeStat of stat.mediaTypeStats) {
                    if (searchType() === mediaTypeStat.mediaType || searchType() === "all") {
                        mediaCount += mediaTypeStat.mediaCount;
                        mediaSize += mediaTypeStat.fileSize;
                        duration += mediaTypeStat.duration;
                    }
                }
            }
        }

        return {
            yearCount,
            categoryCount,
            mediaCount,
            mediaSize,
            duration
        };
    });

    // into the year the way it is being looked at - a year has no categories to count across
    function goToYear(year: string) {
        void navigate({
            to: statsYearRoute.to,
            params: { year },
            search: {
                type: searchType(),
                mode: searchMode() === "category-count" ? "count" : searchMode()
            }
        });
    }

    return (
        <Layout
            toolbar={
                <Toolbar
                    search={search()}
                    onChange={changeSearch}
                    showSummarizeByCategoryCount={true}
                />
            }
        >
            <AsyncBoundary
                queries={[stats]}
                errorTitle="Could not load statistics"
                when={stats.isSuccess}
                skeleton={<SkeletonChart />}
            >
                <StatLayout>
                    <Header year={undefined} />
                    <div class="mb-2">
                        <StatBar
                            statbarData={statbarData()}
                            mediaCountTitle={statbarMediaCountTitle(searchType())}
                        />
                    </div>
                    <div class="my-2">
                        <Treemap
                            seriesName="Summary"
                            data={treeData()}
                            formatFunc={formatForMode(searchMode())}
                            onSelectPoint={point => goToYear(point.name)}
                        />
                    </div>
                </StatLayout>
            </AsyncBoundary>
        </Layout>
    );
};

export default ViewCombined;
