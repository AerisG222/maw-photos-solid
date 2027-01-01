import { Component, For, Show } from "solid-js";

import { describeRefusal } from "../../_contexts/api/ApiError";
import { useProcessingStatus, useRetryProcessing } from "../../_contexts/api/processing";
import {
    ArchiveStatus,
    ProcessingFailure,
    Processor,
    findStuck,
    nameStage
} from "../../_models/ProcessingStatus";
import { plural } from "../../_models/Sharing";
import { formatMoment } from "../../_models/utils/DateUtils";
import { Uuid } from "../../_models/Uuid";
import { categoryViewLink } from "../../category/_routeTree";
import { formatCount, formatStorage } from "../../stats/_funcs";

import Section from "../../_components/layout/Section";
import RouteLink from "../../_router/RouteLink";

const describe = (processor: Processor) => {
    if (!processor.isCurrent) {
        return "Has to be updated, and gets no work until then";
    }

    if (processor.isSilent) {
        return "Stopped asking for work";
    }

    return processor.workingOn.length > 0
        ? `Working on ${processor.workingOn.map(nameStage).join(", ").toLowerCase()}`
        : "Waiting for work";
};

/*
   What becomes of uploaded files: what there is to do, who does it, and what did not work. A
   processor that has stopped says nothing itself, so this is where it shows.

   Read inside a QueryBoundary, which waits for the answer.
*/
const ProcessingSummary: Component = () => {
    const status = useProcessingStatus();
    const retry = useRetryProcessing();

    // what went wrong is shown below
    const tryAgain = (taskIds?: Uuid[]) => void retry.mutate(taskIds).catch(() => undefined);

    const failed = () => status.data.stages.reduce((sum, s) => sum + s.failed, 0);

    return (
        <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-4 px-2">
            <For each={findStuck(status.data)} keyed={s => s.stage}>
                {stage => (
                    <p class="alert alert-warning" role="status">
                        {nameStage(stage().stage)}: {plural(stage().waiting, "file")} waiting, and
                        no processor is running that makes this.
                    </p>
                )}
            </For>
            <Show when={status.data.archive.isLate}>
                <p class="alert alert-warning" role="status">
                    Second copies: {plural(status.data.archive.waiting, "file")} waiting, for more
                    than a day. The server has the only copy.
                </p>
            </Show>

            <Section title="Work">
                <div class="overflow-x-auto">
                    <table class="table table-sm" aria-label="Work">
                        <thead>
                            <tr>
                                <th scope="col">Makes</th>
                                <th scope="col" class="text-right">
                                    Waiting
                                </th>
                                <th scope="col" class="text-right">
                                    To try again
                                </th>
                                <th scope="col" class="text-right">
                                    In progress
                                </th>
                                <th scope="col" class="text-right">
                                    Failed
                                </th>
                                <th scope="col">Waiting since</th>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={status.data.stages} keyed={s => s.stage}>
                                {stage => (
                                    <tr>
                                        <th scope="row" class="font-normal">
                                            {nameStage(stage().stage)}
                                        </th>
                                        <td class="text-right tabular-nums">
                                            {formatCount(stage().waiting)}
                                        </td>
                                        <td class="text-right tabular-nums">
                                            {formatCount(stage().retrying)}
                                        </td>
                                        <td class="text-right tabular-nums">
                                            {formatCount(stage().claimed)}
                                        </td>
                                        <td
                                            class={[
                                                "text-right tabular-nums",
                                                { "font-bold text-error": stage().failed > 0 }
                                            ]}
                                        >
                                            {formatCount(stage().failed)}
                                        </td>
                                        <td class="whitespace-nowrap">
                                            {stage().oldest ? formatMoment(stage().oldest!) : "-"}
                                        </td>
                                    </tr>
                                )}
                            </For>
                        </tbody>
                    </table>
                </div>
            </Section>

            <Section title="Processors">
                <Show
                    when={status.data.processors.length > 0}
                    fallback={
                        <p class="my-1 text-sm text-muted">
                            None has asked for work in the last 30 days.
                        </p>
                    }
                >
                    <div class="overflow-x-auto">
                        <table class="table table-sm" aria-label="Processors">
                            <thead>
                                <tr>
                                    <th scope="col">Name</th>
                                    <th scope="col">Makes</th>
                                    <th scope="col">Now</th>
                                    <th scope="col">Last seen</th>
                                </tr>
                            </thead>
                            <tbody>
                                <For each={status.data.processors} keyed={p => p.name}>
                                    {processor => (
                                        <tr>
                                            <th scope="row" class="font-normal">
                                                {processor().name}
                                            </th>
                                            <td>{processor().stages.map(nameStage).join(", ")}</td>
                                            <td
                                                class={{
                                                    "text-error":
                                                        processor().isSilent ||
                                                        !processor().isCurrent
                                                }}
                                            >
                                                {describe(processor())}
                                            </td>
                                            <td class="whitespace-nowrap">
                                                {formatMoment(processor().lastSeen)}
                                            </td>
                                        </tr>
                                    )}
                                </For>
                            </tbody>
                        </table>
                    </div>
                </Show>
            </Section>

            <Section title="Second copies">
                <SecondCopies archive={status.data.archive} />
            </Section>

            <Show when={retry.error}>
                {error => (
                    <p class="text-error" role="alert">
                        {describeRefusal(error())}
                    </p>
                )}
            </Show>

            <Show when={failed() > 0}>
                <Section title={`Failed (${formatCount(failed())})`}>
                    <div class="my-1 flex flex-wrap items-center justify-between gap-2">
                        <p class="text-sm text-muted">
                            Each was tried a few times. Once what is wrong has been put right, it
                            can be tried again.
                        </p>
                        <button
                            type="button"
                            class="btn btn-sm"
                            disabled={retry.isPending}
                            onClick={() => tryAgain()}
                        >
                            Try all again
                        </button>
                    </div>
                    <ul class="flex flex-col" aria-label="Failed">
                        <For each={status.data.failures} keyed={f => f.id}>
                            {failure => (
                                <Failure
                                    failure={failure()}
                                    disabled={retry.isPending}
                                    onRetry={() => tryAgain([failure().id])}
                                />
                            )}
                        </For>
                    </ul>
                </Section>
            </Show>
        </div>
    );
};

const SecondCopies: Component<{ archive: ArchiveStatus }> = props => (
    <div class="my-1 flex flex-col gap-1 text-sm">
        <p>
            {props.archive.waiting > 0
                ? `${plural(props.archive.waiting, "original")} (${formatStorage(props.archive.bytes)}) waiting to be copied to AWS.`
                : "Every published original has one, on AWS."}
        </p>
        <p class="text-muted">
            {formatCount(props.archive.archived)} copied
            <Show when={props.archive.lastArchived}>
                {last => <>, the last one {formatMoment(last())}</>}
            </Show>
            . Originals in drafts get none until they are shared.
        </p>
        <Show when={props.archive.failed > 0}>
            <p class="break-words text-error">
                {plural(props.archive.failed, "file")} could not be copied, and will be tried again:{" "}
                {props.archive.error}
            </p>
        </Show>
    </div>
);

const Failure: Component<{
    failure: ProcessingFailure;
    disabled: boolean;
    onRetry: () => void;
}> = props => {
    const name = () => props.failure.fileName ?? "A file of the library";

    return (
        <li class="flex items-start justify-between gap-4 border-b border-base-300 py-2 text-sm last:border-b-0">
            <div class="min-w-0">
                <span class="font-bold break-all">{name()}</span>
                <Show when={props.failure.fileSize}>
                    {size => <span class="text-muted"> {formatStorage(size())}</span>}
                </Show>
                <span class="block text-muted">
                    {nameStage(props.failure.stage)}
                    <Show when={props.failure.categoryName}>
                        {category => (
                            <>
                                {" for "}
                                <RouteLink
                                    class="link"
                                    link={categoryViewLink(
                                        "grid",
                                        String(props.failure.categoryYear),
                                        props.failure.categorySlug!
                                    )}
                                >
                                    {category()}
                                </RouteLink>
                            </>
                        )}
                    </Show>
                    <Show when={props.failure.userName}>{user => <>, sent by {user()}</>}</Show>
                    <Show when={props.failure.finished}>
                        {finished => <>, {formatMoment(finished())}</>}
                    </Show>
                </span>
                <span class="block break-words text-error">{props.failure.error}</span>
            </div>
            <button
                type="button"
                class="btn btn-xs shrink-0"
                aria-label={`Try ${name()} again`}
                disabled={props.disabled}
                onClick={() => props.onRetry()}
            >
                Try again
            </button>
        </li>
    );
};

export default ProcessingSummary;
