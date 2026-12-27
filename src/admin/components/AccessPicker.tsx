import { Component, For, Show, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { AccessDraft, AccessGroup, Role } from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

interface Props {
    groups: readonly AccessGroup[];
    roles: readonly Role[];
    value: AccessDraft;
    // the roles they hold already, which stay theirs even if the reader could not give them
    held?: readonly Uuid[];
    disabled?: boolean;
    onChange: (value: AccessDraft) => void;
}

const toggled = (ids: readonly Uuid[], id: Uuid, on: boolean) =>
    on ? [...ids, id] : ids.filter(x => x !== id);

/*
   What somebody can see, beside what they can do - the two questions about a
   person, kept apart on screen as they are in fact.

   The admin group is not offered: it comes with the admin role.
*/
const AccessPicker: Component<Props> = props => {
    const [auth] = useContext(AuthContext);

    // the API refuses a role allowing more than whoever gives it may do themselves
    const isBeyondReader = (role: Role) =>
        !props.held?.includes(role.id) &&
        role.permissions.some(p => !auth.accountStatus?.permissions?.includes(p));

    return (
        <div class="grid gap-4 sm:grid-cols-2">
            <fieldset disabled={props.disabled} class="min-w-0">
                <legend class="head3">Groups - what they can see</legend>
                <For each={props.groups.filter(g => !g.isAdmin)} keyed={g => g.id}>
                    {group => (
                        <label class="flex items-center gap-2 py-1 text-sm">
                            <input
                                type="checkbox"
                                class="checkbox checkbox-sm"
                                checked={props.value.groups.includes(group().id)}
                                onChange={evt =>
                                    props.onChange({
                                        ...props.value,
                                        groups: toggled(
                                            props.value.groups,
                                            group().id,
                                            evt.currentTarget.checked
                                        )
                                    })
                                }
                            />
                            {group().name}
                        </label>
                    )}
                </For>
            </fieldset>

            <fieldset disabled={props.disabled} class="min-w-0">
                <legend class="head3">Roles - what they can do</legend>
                <p class="text-xs text-muted">Most people need none.</p>
                <For each={props.roles} keyed={r => r.id}>
                    {role => (
                        <label class="flex items-start gap-2 py-1 text-sm">
                            <input
                                type="checkbox"
                                class="checkbox checkbox-sm"
                                aria-label={role().name}
                                checked={props.value.roles.includes(role().id)}
                                disabled={isBeyondReader(role())}
                                onChange={evt =>
                                    props.onChange({
                                        ...props.value,
                                        roles: toggled(
                                            props.value.roles,
                                            role().id,
                                            evt.currentTarget.checked
                                        )
                                    })
                                }
                            />
                            <span class="min-w-0">
                                {role().name}
                                <span class="block text-xs text-muted">
                                    {role().description}
                                    <Show when={role().isSystem}>, and sees everything</Show>
                                </span>
                            </span>
                        </label>
                    )}
                </For>
            </fieldset>
        </div>
    );
};

export default AccessPicker;
