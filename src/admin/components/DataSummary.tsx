import { Component } from "solid-js";

import { useAdminSummary } from "../../_contexts/api/stats";
import { formatCount, formatDuration, formatStorage } from "../../stats/_funcs";

import Backlog from "./Backlog";
import Figures from "./Figures";
import Section from "../../_components/layout/Section";
import SizeTable from "./SizeTable";

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const formatWhen = (when: string | null) => (when ? dates.format(new Date(when)) : "Never");

/*
   The state of the data. The jobs' backlogs come first, being the part that
   changes and the part that can go wrong: something still waiting beside a last
   run long ago is a job that has stopped.

   Read inside a QueryBoundary, which waits for the answer.
*/
const DataSummary: Component = () => {
    const summary = useAdminSummary();
    const library = () => summary.data.library;
    const locations = () => summary.data.locations;
    const landmarks = () => summary.data.landmarks;
    const areas = () => summary.data.landmarkAreas;
    const people = () => summary.data.people;

    return (
        <div class="mb-4 flex flex-col gap-4 px-2">
            <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Backlog
                    title="Reverse geocoding"
                    unit="locations"
                    waiting={locations().awaitingGeocode}
                    total={locations().total}
                    figures={[
                        { label: "Last geocoded", value: formatWhen(locations().lastGeocoded) },
                        {
                            label: "Geocoded without a place",
                            value: formatCount(locations().geocodedWithoutPlace)
                        }
                    ]}
                />
                <Backlog
                    title="Landmarks"
                    unit="areas"
                    waiting={areas().neverTried + areas().failed}
                    total={areas().total}
                    figures={[
                        { label: "Last looked up", value: formatWhen(landmarks().lastLookedUp) },
                        {
                            label: "Failed, to be retried",
                            value: formatCount(areas().failed)
                        },
                        {
                            label: "Photos & videos waiting",
                            value: formatCount(areas().mediaWaiting),
                            note: "In an area not tried yet"
                        },
                        {
                            label: "Types waiting for details",
                            value: formatCount(landmarks().typesAwaitingFetch)
                        }
                    ]}
                />
                <Backlog
                    title="GPS corrections"
                    unit="photos & videos"
                    waiting={locations().mediaAwaitingCorrection}
                />
            </div>

            <div class="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Section title="Library">
                    <Figures
                        figures={[
                            { label: "Categories", value: formatCount(library().categories) },
                            { label: "Photos & videos", value: formatCount(library().media) },
                            ...library().types.map(t => ({
                                label: `Type: ${t.type}`,
                                value:
                                    formatCount(t.media) +
                                    (t.duration > 0 ? ` (${formatDuration(t.duration)})` : "")
                            })),
                            {
                                label: "Without a location",
                                value: formatCount(library().mediaWithoutLocation)
                            },
                            {
                                label: "With a corrected location",
                                value: formatCount(library().mediaWithLocationOverride)
                            },
                            {
                                label: "In no category",
                                value: formatCount(library().mediaWithoutCategory)
                            }
                        ]}
                    />
                </Section>

                <Section title="Places">
                    <Figures
                        figures={[
                            { label: "Locations", value: formatCount(locations().total) },
                            {
                                label: "Unused locations",
                                value: formatCount(locations().unused),
                                note: "No photo or video refers to them"
                            },
                            { label: "Places", value: formatCount(locations().places) },
                            {
                                label: "Points of interest",
                                value: formatCount(locations().pointsOfInterest)
                            },
                            { label: "Landmarks", value: formatCount(landmarks().total) },
                            { label: "Landmarks shown", value: formatCount(landmarks().shown) },
                            { label: "Landmark types", value: formatCount(landmarks().types) }
                        ]}
                    />
                </Section>

                <Section title="People & activity">
                    <Figures
                        figures={[
                            { label: "People named", value: formatCount(people().named) },
                            { label: "People unnamed", value: formatCount(people().unnamed) },
                            {
                                label: "People set aside",
                                value: formatCount(people().setAside),
                                note: "Given a status instead of a name"
                            },
                            { label: "Faces", value: formatCount(people().faces) },
                            {
                                label: "Faces of nobody yet",
                                value: formatCount(people().facesUnassigned)
                            },
                            { label: "Users", value: formatCount(summary.data.activity.users) },
                            {
                                label: "Comments",
                                value: formatCount(summary.data.activity.comments)
                            },
                            {
                                label: "Favorite photos & videos",
                                value: formatCount(summary.data.activity.favoriteMedia)
                            },
                            {
                                label: "Favorite categories",
                                value: formatCount(summary.data.activity.favoriteCategories)
                            }
                        ]}
                    />
                </Section>
            </div>

            <div class="grid items-start gap-4 lg:grid-cols-2">
                <Section title="Files">
                    <Figures
                        figures={[
                            { label: "Files", value: formatCount(summary.data.files.files) },
                            { label: "Storage", value: formatStorage(summary.data.files.bytes) }
                        ]}
                    />
                    <SizeTable
                        label="Files by scale"
                        nameHeading="Scale"
                        countHeading="Files"
                        rows={summary.data.files.scales.map(s => ({
                            name: s.scale,
                            count: s.files,
                            bytes: s.bytes
                        }))}
                    />
                </Section>

                <Section title="Database">
                    <Figures
                        figures={[
                            { label: "Storage", value: formatStorage(summary.data.database.bytes) }
                        ]}
                    />
                    <SizeTable
                        label="Database tables"
                        nameHeading="Table"
                        countHeading="Rows (estimate)"
                        rows={summary.data.database.tables.map(t => ({
                            name: t.name,
                            count: t.rows,
                            bytes: t.bytes
                        }))}
                    />
                </Section>
            </div>
        </div>
    );
};

export default DataSummary;
