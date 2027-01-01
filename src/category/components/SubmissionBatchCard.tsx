import { Component, Show, createMemo, createSignal } from "solid-js";

import BulkEditPreview from "../../_media/bulk-edit/BulkEditPreview";
import GroupPicker from "../../_media/access/GroupPicker";
import PhotoPicker from "../../_media/PhotoPicker";
import {
    useApproveSubmissions,
    useDeclineSubmissions,
    useSharedGroups
} from "../../_contexts/api/sharing";
import { Media } from "../../_models/Media";
import { nameOf, plural } from "../../_models/Sharing";
import { SubmissionBatch } from "../../_models/Submission";
import { Uuid } from "../../_models/Uuid";
import DownloadOriginal from "./DownloadOriginal";

import Problem from "../../sharing/components/Problem";

// as the API has it
const MAX_REASON_LENGTH = 500;

/*
   What one person added to the category this is shown in. All of it is chosen to begin with, as most is
   approved whole, and what to leave out is quicker to point at.
*/
const SubmissionBatchCard: Component<{ batch: SubmissionBatch }> = props => {
    const approve = useApproveSubmissions();
    const decline = useDeclineSubmissions();

    // what was left out, rather than chosen: one added while this is open is chosen too
    const [left, setLeft] = createSignal<ReadonlySet<string>>(new Set());
    const [openIndex, setOpenIndex] = createSignal<number>();
    // undefined for everybody the category is shared with
    const [groups, setGroups] = createSignal<Uuid[]>();
    // undefined until declining is chosen
    const [reason, setReason] = createSignal<string>();

    const shared = useSharedGroups(
        () => props.batch.categoryId,
        () => true
    );
    // to restrict a photo to the only group there is says nothing
    const choices = () => shared.data ?? [];

    const photos = createMemo(() => props.batch.submissions.map(s => s.media));
    const selected = createMemo(
        () => new Set<string>(photos().flatMap(m => (left().has(m.id) ? [] : [m.id])))
    );
    const isPending = () => approve.isPending || decline.isPending;
    const canDecide = () => selected().size > 0 && !isPending();

    const toggle = (id: string) =>
        setLeft(current => {
            const next = new Set(current);

            if (!next.delete(id)) {
                next.add(id);
            }

            return next;
        });

    const request = () => ({ id: props.batch.categoryId, mediaIds: [...selected()] as Uuid[] });

    const onApprove = () => {
        const only = groups();

        decline.reset();
        // what went wrong is shown below, and what was decided leaves the list
        approve.mutate({ ...request(), ...(only ? { groups: only } : {}) }).catch(() => undefined);
    };

    const onDecline = () => {
        const why = reason()?.trim();

        approve.reset();
        decline.mutate({ ...request(), ...(why ? { reason: why } : {}) }).catch(() => undefined);
    };

    const originalOf = (id: Uuid) => props.batch.submissions.find(s => s.media.id === id)?.original;

    const count = () => plural(selected().size, "media item");

    return (
        <article
            aria-label={`From ${nameOf({ name: props.batch.submittedByName })}`}
            class="border-b border-base-300 py-3 last:border-b-0"
        >
            <h3 class="head3 m-0">
                {nameOf({ name: props.batch.submittedByName })} added{" "}
                {plural(props.batch.submissions.length, "media item")}
            </h3>

            <div class="my-2">
                <PhotoPicker
                    label="Media to decide about"
                    photos={photos()}
                    selected={selected()}
                    disabled={isPending()}
                    onToggle={toggle}
                    onOpen={id => setOpenIndex(photos().findIndex(m => m.id === id))}
                />
            </div>

            <Show when={choices().length > 1}>
                <fieldset class="my-2 text-sm">
                    <legend>Who sees them once approved</legend>
                    <label class="flex cursor-pointer items-center gap-2">
                        <input
                            type="radio"
                            class="radio radio-sm"
                            name={`audience-${props.batch.id}`}
                            checked={!groups()}
                            onChange={() => setGroups(undefined)}
                        />
                        everybody it is shared with
                    </label>
                    <label class="flex cursor-pointer items-center gap-2">
                        <input
                            type="radio"
                            class="radio radio-sm"
                            name={`audience-${props.batch.id}`}
                            checked={!!groups()}
                            onChange={() => setGroups([])}
                        />
                        only some of its groups
                    </label>
                    <Show when={groups()}>
                        {chosen => (
                            <div class="ml-6">
                                <GroupPicker
                                    groups={choices()}
                                    selected={chosen()}
                                    onChange={setGroups}
                                />
                            </div>
                        )}
                    </Show>
                </fieldset>
            </Show>

            <Show
                when={reason() !== undefined}
                fallback={
                    <div class="flex flex-wrap gap-2">
                        <button
                            type="button"
                            class="btn btn-sm btn-primary"
                            // nobody chosen is not the same as everybody
                            disabled={!canDecide() || groups()?.length === 0}
                            onClick={onApprove}
                        >
                            Approve {count()}
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline"
                            disabled={!canDecide()}
                            onClick={() => setReason("")}
                        >
                            Decline
                        </button>
                    </div>
                }
            >
                <div class="flex flex-wrap items-end gap-2">
                    <label class="min-w-60 grow text-sm">
                        Why, for {nameOf({ name: props.batch.submittedByName })} to read
                        <input
                            type="text"
                            class="input input-sm w-full"
                            placeholder="optional"
                            maxlength={MAX_REASON_LENGTH}
                            value={reason() ?? ""}
                            onInput={evt => setReason(evt.currentTarget.value)}
                        />
                    </label>
                    <button
                        type="button"
                        class="btn btn-sm btn-error"
                        disabled={!canDecide()}
                        onClick={onDecline}
                    >
                        Decline {count()}
                    </button>
                    <button type="button" class="btn btn-sm" onClick={() => setReason(undefined)}>
                        Cancel
                    </button>
                </div>
            </Show>

            <Problem error={approve.error ?? decline.error} />

            <BulkEditPreview
                items={photos().map((media: Media) => ({
                    media,
                    isSelected: selected().has(media.id)
                }))}
                index={openIndex()}
                onIndexChange={setOpenIndex}
                onToggle={media => toggle(media.id)}
                onClose={() => setOpenIndex(undefined)}
                describeRestriction={() => undefined}
                renderActions={media => (
                    <Show when={originalOf(media.id)}>
                        {original => <DownloadOriginal original={original()} />}
                    </Show>
                )}
            />
        </article>
    );
};

export default SubmissionBatchCard;
