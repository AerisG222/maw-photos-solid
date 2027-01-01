import { Component, For, Show } from "solid-js";

import { useDecideShareRequest, useShareRequests } from "../../_contexts/api/access";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { ShareRequest, nameOf, plural } from "../../_models/Sharing";
import { formatDate } from "../../_models/utils/DateUtils";
import { categoryViewLink } from "../../category/_routeTree";

import Section from "../../_components/layout/Section";
import RouteLink from "../../_router/RouteLink";

/*
   People asking to share what is theirs with one of the site's groups. Nothing at all when
   nobody is, which is most of the time, and nothing waits for it.
*/
const ShareRequests: Component = () => {
    const requests = useShareRequests();
    const decide = useDecideShareRequest();

    const answer = (request: ShareRequest, approve: boolean) => {
        const { categoryId, groupId } = request;

        // what went wrong is shown below
        decide.mutate({ categoryId, groupId, approve }).catch(() => undefined);
    };

    return (
        <Show when={(requests.data ?? []).length > 0 || decide.error}>
            <Section title={`Asking to share (${(requests.data ?? []).length})`}>
                <ul class="flex flex-col" aria-label="Asking to share">
                    <For each={requests.data} keyed={r => r.id}>
                        {request => (
                            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 py-2 last:border-b-0">
                                <div class="min-w-0 grow">
                                    <Show
                                        when={request().mediaCount > 0}
                                        fallback={request().categoryName}
                                    >
                                        <RouteLink
                                            class="link"
                                            link={categoryViewLink(
                                                "grid",
                                                String(request().categoryYear),
                                                request().categorySlug
                                            )}
                                        >
                                            {request().categoryName}
                                        </RouteLink>
                                    </Show>{" "}
                                    with <strong>{request().groupName}</strong>
                                    <span class="block text-xs text-muted">
                                        {nameOf({ name: request().requestedByName })} asked{" "}
                                        {formatDate(request().created)}.{" "}
                                        {plural(request().mediaCount, "media item")} would be seen
                                        by {plural(request().memberCount, "person", "people")}.
                                    </span>
                                </div>
                                <div class="flex shrink-0 gap-2">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-primary btn-outline"
                                        aria-label={`Share ${request().categoryName} with ${request().groupName}`}
                                        disabled={decide.isPending}
                                        onClick={() => answer(request(), true)}
                                    >
                                        Share
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline"
                                        aria-label={`Do not share ${request().categoryName} with ${request().groupName}`}
                                        disabled={decide.isPending}
                                        onClick={() => answer(request(), false)}
                                    >
                                        Decline
                                    </button>
                                </div>
                            </li>
                        )}
                    </For>
                </ul>
                <Show when={decide.error}>
                    <p role="alert" class="text-sm text-error">
                        {describeRefusal(decide.error)}
                    </p>
                </Show>
            </Section>
        </Show>
    );
};

export default ShareRequests;
