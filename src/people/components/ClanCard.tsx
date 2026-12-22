import { Component, For, Show } from "solid-js";

import { Clan } from "../../_models/Clan";
import { feedLink } from "../../_media/feed/_routes";

import Icon from "../../_components/icon/Icon";
import PersonAvatar from "../../_components/avatar/PersonAvatar";
import Tooltip from "../../_components/tooltip/Tooltip";
import RouteLink from "../../_router/RouteLink";

// enough faces to recognize the clan at a glance; the rest are counted
const FACES_SHOWN = 5;

interface Props {
    clan: Clan;
    onEditMembers: (clan: Clan) => void;
    onRename: (clan: Clan) => void;
    onDelete: (clan: Clan) => void;
}

const ClanCard: Component<Props> = props => {
    const shown = () => props.clan.members.slice(0, FACES_SHOWN);
    const hidden = () => Math.max(0, props.clan.members.length - FACES_SHOWN);

    const memberSummary = () => {
        const count = props.clan.members.length;

        return count === 1 ? "1 person" : `${count} people`;
    };

    return (
        <div class="flex flex-col gap-2 border rounded-sm bg-base-200 border-secondary/20 p-3 min-w-55">
            {/*
                The name and faces open the clan's media; the buttons below manage
                the clan itself. Browsing is the common errand, so it gets the
                large target.
            */}
            <RouteLink
                link={feedLink({ kind: "clan", id: props.clan.id })}
                class="flex flex-col gap-2 hover:text-primary transition-colors duration-200 ease-out"
                title={`View media for ${props.clan.name}`}
            >
                <div class="flex items-baseline gap-2">
                    <span class="font-bold truncate">{props.clan.name}</span>
                    <span class="text-sm text-muted">{memberSummary()}</span>
                </div>

                <Show
                    when={props.clan.members.length > 0}
                    fallback={
                        /*
                           Either nobody was ever added, or the members are no
                           longer visible to this user - the API cannot tell the
                           two apart without leaking who it dropped, so neither
                           can this
                        */
                        <p class="text-sm text-muted">No people in this clan yet.</p>
                    }
                >
                    {/* -space-x pulls the faces into an overlapping row */}
                    <div class="avatar-group -space-x-3">
                        <For each={shown()}>
                            {person => (
                                <PersonAvatar person={person} size="w-9" title={person.name} />
                            )}
                        </For>

                        <Show when={hidden() > 0}>
                            <div class="avatar avatar-placeholder">
                                <div class="w-9 bg-base-300 text-xs">
                                    <span>+{hidden()}</span>
                                </div>
                            </div>
                        </Show>
                    </div>
                </Show>
            </RouteLink>

            <div class="flex flex-row gap-1">
                <button
                    class="btn btn-xs btn-outline btn-primary"
                    title="Choose who belongs to this clan"
                    aria-label={`People in ${props.clan.name}`}
                    onClick={() => props.onEditMembers(props.clan)}
                >
                    <Icon classes="icon-[ic--round-group-add]" />
                    People
                </button>
                <button
                    class="btn btn-xs btn-outline"
                    title="Rename this clan"
                    aria-label={`Rename ${props.clan.name}`}
                    onClick={() => props.onRename(props.clan)}
                >
                    <Icon classes="icon-[ic--round-edit]" />
                    Rename
                </button>
                <Tooltip
                    as="button"
                    content="Delete this clan"
                    class="btn btn-xs btn-outline btn-error"
                    aria-label={`Delete ${props.clan.name}`}
                    onClick={() => props.onDelete(props.clan)}
                >
                    <Icon classes="icon-[ic--round-delete]" />
                </Tooltip>
            </div>
        </div>
    );
};

export default ClanCard;
