import { Component, For, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { useAccessGroups } from "../../_contexts/api/access";
import {
    useInvitations,
    useKnownPeople,
    useOwnGroups,
    useRevokeInvitation
} from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { canManageUsers } from "../../_models/AccountStatus";
import { Invitation, describeInvitation, isMine } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { formatDate } from "../../_models/utils/DateUtils";

import Section from "../../_components/layout/Section";
import InviteForm from "./InviteForm";
import Problem from "./Problem";

// inviting people, and what became of each invitation
const InvitationList: Component = () => {
    const [auth] = useContext(AuthContext);
    const invitations = suspending(useInvitations());
    const ownGroups = useOwnGroups();
    // whoever manages users can let people into the site's groups too
    const siteGroups = useAccessGroups(() => canManageUsers(auth.accountStatus));
    const people = useKnownPeople();
    const revoke = useRevokeInvitation();

    const [groupId, setGroupId] = createSignal("");

    const groups = () => [
        ...(ownGroups.data ?? []).filter(g => isMine(g, auth.accountStatus)),
        ...(siteGroups.data ?? []).filter(g => !g.isAdmin)
    ];

    // let in with no group, and not put in one since: they see nothing until they are
    const isNew = (invitation: Invitation) =>
        invitation.state === "accepted" &&
        !invitation.groupId &&
        !!people.data?.some(p => p.id === invitation.acceptedBy && p.groupIds.length === 0);

    return (
        <>
            <Section title="Invite somebody">
                <p class="my-2 text-sm text-muted">
                    The site is by invitation only. Your link lets one person in, to see what is
                    shared with the group you choose and nothing else. They can not invite anybody
                    themselves.
                </p>
                <label class="my-2 flex flex-col items-start text-sm">
                    Into the group
                    <select
                        class="select select-sm w-auto min-w-60"
                        value={groupId()}
                        onChange={evt => setGroupId(evt.currentTarget.value)}
                    >
                        <option value="">None yet - I will decide later</option>
                        <For each={groups()} keyed={g => g.id}>
                            {group => <option value={group().id}>{group().name}</option>}
                        </For>
                    </select>
                </label>
                {/* another group is another link, so the one made for the last is put away */}
                <Show when={groupId() || "none"} keyed>
                    {id => <InviteForm groupId={id === "none" ? undefined : (id as Uuid)} />}
                </Show>
            </Section>

            <Show when={invitations.data.length > 0}>
                <Section title="Sent">
                    <ul class="flex flex-col" aria-label="Sent">
                        <For each={invitations.data} keyed={i => i.id}>
                            {invitation => (
                                <li class="flex items-center gap-4 border-b border-base-300 py-2 last:border-b-0">
                                    <div class="min-w-0 grow">
                                        {describeInvitation(invitation(), formatDate)}
                                        <Show when={isNew(invitation())}>
                                            <span class="badge badge-sm badge-warning ml-2">
                                                in no group of yours yet
                                            </span>
                                        </Show>
                                        <span class="block text-xs text-muted">
                                            {invitation().groupName
                                                ? `To ${invitation().groupName}`
                                                : "To no group"}
                                            {invitation().email
                                                ? `, for ${invitation().email}`
                                                : ""}
                                            , made {formatDate(invitation().created)}
                                        </span>
                                    </div>
                                    <Show when={invitation().state === "waiting"}>
                                        <button
                                            type="button"
                                            class="btn btn-xs btn-outline"
                                            aria-label={`Revoke the invitation ${invitation().email ? `for ${invitation().email}` : `made ${formatDate(invitation().created)}`}`}
                                            disabled={revoke.isPending}
                                            onClick={() => {
                                                revoke
                                                    .mutate(invitation().id)
                                                    // shown below
                                                    .catch(() => undefined);
                                            }}
                                        >
                                            Revoke
                                        </button>
                                    </Show>
                                </li>
                            )}
                        </For>
                    </ul>
                    <Problem error={revoke.error} />
                </Section>
            </Show>
        </>
    );
};

export default InvitationList;
