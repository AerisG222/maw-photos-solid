import { Component, For } from "solid-js";

import { useTakeOutOfCategory } from "../../_contexts/api/sharing";
import { Submission } from "../../_models/Submission";
import { formatDate } from "../../_models/utils/DateUtils";
import { getMediaTeaserUrl } from "../../_models/utils/MediaUtils";

import Section from "../../_components/layout/Section";
import Problem from "./Problem";

const describe = ({ created, declinedAt, reason }: Submission) =>
    declinedAt
        ? `declined ${formatDate(declinedAt)}${reason ? `: ${reason}` : ""}`
        : `waiting for approval since ${formatDate(created)}`;

// the reader's own, until somebody decides - or to see that they said no, and why
const YourSubmissions: Component<{ submissions: Submission[] }> = props => {
    const takeOut = useTakeOutOfCategory();

    const withdraw = (submission: Submission) => {
        takeOut
            .mutate({ id: submission.media.categoryId, mediaIds: [submission.media.id] })
            // shown below
            .catch(() => undefined);
    };

    return (
        <Section title="Waiting or declined">
            <ul class="flex flex-col" aria-label="Waiting or declined">
                <For each={props.submissions} keyed={s => s.id}>
                    {submission => (
                        <li class="flex items-center gap-4 border-b border-base-300 py-2 last:border-b-0">
                            <img
                                src={getMediaTeaserUrl(submission().media)}
                                alt=""
                                class="h-12 w-16 shrink-0 rounded-sm object-cover"
                                loading="lazy"
                            />
                            <div class="min-w-0 grow">
                                {submission().categoryName}
                                <span class="block text-xs text-muted">
                                    {describe(submission())}
                                </span>
                            </div>
                            <button
                                type="button"
                                class="btn btn-xs btn-outline"
                                aria-label={`${submission().declinedAt ? "Clear" : "Withdraw"} ${submission().media.slug}`}
                                disabled={takeOut.isPending}
                                onClick={() => withdraw(submission())}
                            >
                                {submission().declinedAt ? "Clear" : "Withdraw"}
                            </button>
                        </li>
                    )}
                </For>
            </ul>
            <Problem error={takeOut.error} />
        </Section>
    );
};

export default YourSubmissions;
