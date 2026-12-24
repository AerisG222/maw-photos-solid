import { Component, For, Show } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { useGpsOverrideReview } from "../../_contexts/api/stats";
import { FarMeters, formatMeters } from "../../_media/bulk-edit/_movedGps";
import { MediaViewBulkEdit } from "../../_models/MediaView";
import { categoryViewLink } from "../../category/_routeTree";
import { formatCount } from "../../stats/_funcs";

/*
   The categories where an override replaced locations the files recorded - to
   find the ones it was never meant for. Bulk edit once changed photos its
   filter was hiding, which were the ones that already had a location.

   Worst first, as the API sends them. A category leaves the list once its
   overrides are cleared; one that was meant stays, usually far down it.

   Read inside a QueryBoundary, which waits for the answer.
*/
const GpsOverrideTable: Component = () => {
    const review = useGpsOverrideReview();

    return (
        <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-3 px-4">
            <p class="text-sm text-muted">
                Categories where a GPS override replaced a location the photo's own file recorded.
                Spots counts the different coordinates those photos had, and how many they have now:
                many becoming one, a long way off, is the mark of an override that reached photos it
                was not meant for. Open a category to check it in bulk edit: "Overrides Replacing an
                Original" there shows just these photos, "Group by Shared Override" puts the
                furthest moved first, and clearing the override puts the original location back.
            </p>

            <Show
                when={review.data.length > 0}
                fallback={<p class="text-sm text-muted">No overrides replace an original.</p>}
            >
                <div class="overflow-x-auto">
                    <table class="table table-sm" aria-label="Categories to review">
                        <thead>
                            <tr>
                                <th scope="col">Year</th>
                                <th scope="col">Category</th>
                                <th scope="col" class="text-right">
                                    Overridden
                                </th>
                                <th scope="col" class="text-right">
                                    Moved over {formatMeters(FarMeters)}
                                </th>
                                <th scope="col" class="text-right">
                                    Spots
                                </th>
                                <th scope="col" class="text-right">
                                    Typical move
                                </th>
                                <th scope="col" class="text-right">
                                    Furthest
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={review.data} keyed={r => r.categoryId}>
                                {row => (
                                    <tr>
                                        <td class="text-muted tabular-nums">
                                            {row().categoryYear}
                                        </td>
                                        <th scope="row" class="font-normal">
                                            <Link
                                                {...categoryViewLink(
                                                    MediaViewBulkEdit,
                                                    String(row().categoryYear),
                                                    row().categorySlug
                                                )}
                                                class="link"
                                            >
                                                {row().categoryName}
                                            </Link>
                                        </th>
                                        <td class="text-right tabular-nums">
                                            {formatCount(row().overridden)} of{" "}
                                            {formatCount(row().withRecorded)}
                                        </td>
                                        <td
                                            class={[
                                                "text-right tabular-nums",
                                                { "font-bold text-warning": row().movedFar > 0 }
                                            ]}
                                        >
                                            {formatCount(row().movedFar)}
                                        </td>
                                        <td class="text-right tabular-nums whitespace-nowrap">
                                            {formatCount(row().spotsBefore)} to{" "}
                                            {formatCount(row().spotsAfter)}
                                        </td>
                                        <td class="text-right tabular-nums whitespace-nowrap">
                                            {formatMeters(row().medianMeters)}
                                        </td>
                                        <td class="text-right tabular-nums whitespace-nowrap">
                                            {formatMeters(row().maxMeters)}
                                        </td>
                                    </tr>
                                )}
                            </For>
                        </tbody>
                    </table>
                </div>
            </Show>
        </div>
    );
};

export default GpsOverrideTable;
