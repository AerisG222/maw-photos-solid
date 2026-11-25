import { Component, For, Show, createMemo } from "solid-js";

import { suspending } from "../../_contexts/api/_queryHooks";
import { useFaces } from "../../_contexts/api/media";
import { usePeople } from "../../_contexts/api/people";
import { Media } from "../../_models/Media";
import { feedLink } from "../feed/_routes";
import { peopleInFaces } from "../faces/_peopleInFaces";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import RouteLink from "../../_router/RouteLink";
import PersonAvatar from "../../_components/avatar/PersonAvatar";

interface Props {
    activeMedia: Media | undefined;
}

/*
   Who is in a photograph.

   The faces were already found and named - but the only way to see them was the
   face overlay, which draws boxes and a strip of people *over the photograph*,
   and only while highlighting is switched on. So finding out who was in a
   picture meant covering it. This lists them beside it instead, each name
   leading to everything else that person is in.

   The two answer the same question differently and share how it is answered -
   see _peopleInFaces - so the overlay and this card cannot disagree about who
   counts.
*/
const WhoCard: Component<Props> = props => {
    const mediaId = () => props.activeMedia?.id;
    // read under the boundary below: the first answers wait there, a failure throws to it
    const faces = suspending(useFaces(mediaId));
    const people = suspending(usePeople());

    // lazy, so it is first worked out where it is first read - under the boundary
    const found = createMemo(() => peopleInFaces(faces.data, people.data), { lazy: true });

    const unidentifiedLabel = () => {
        const count = found().unidentified;

        return `${count} ${count === 1 ? "face" : "faces"} not yet named`;
    };

    return (
        // keyed by the photo, so stepping to one not asked about yet brings the dots back
        <QueryBoundary
            errorTitle="Could not load who is in this photograph"
            skeleton={<Loading />}
            on={mediaId()}
        >
            <Show
                when={found().people.length > 0 || found().unidentified > 0}
                fallback={<p class="text-sm text-muted">Nobody was found in this photograph.</p>}
            >
                <ul class="flex flex-col gap-1" aria-label="People in this photograph">
                    <For each={found().people}>
                        {person => (
                            <li>
                                <RouteLink
                                    link={feedLink({ kind: "person", id: person.id })}
                                    class="flex items-center gap-2 rounded-field px-2 py-1 hover:bg-base-300 hover:text-primary"
                                >
                                    {/* the name is printed beside it */}
                                    <PersonAvatar person={person} size="w-8" alt="" />

                                    <span class="min-w-0 grow truncate">{person.name}</span>
                                </RouteLink>
                            </li>
                        )}
                    </For>
                </ul>

                {/*
                        Counted rather than hidden: a face the detector found but
                        nobody has named is a prompt to go and name it, and
                        leaving it out would make the list look complete when it
                        is not.
                    */}
                <Show when={found().unidentified > 0}>
                    <p class="mt-2 px-2 text-sm text-muted">{unidentifiedLabel()}</p>
                </Show>
            </Show>
        </QueryBoundary>
    );
};

export default WhoCard;
