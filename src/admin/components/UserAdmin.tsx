import { Component, For, Show, createMemo, createSignal, latest } from "solid-js";

import { useAccessGroups, useAccessUsers, useRoles } from "../../_contexts/api/access";
import { suspending } from "../../_contexts/api/_queryHooks";
import { AccessUser } from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

import SearchField from "../../_components/input/SearchField";
import CreateUserDialog from "./CreateUserDialog";
import PendingSignIns from "./PendingSignIns";
import Section from "../../_components/layout/Section";
import UserDialog from "./UserDialog";

const matches = (user: AccessUser, term: string) =>
    user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term);

/*
   Everybody who can use the site, and before them whoever is waiting to.

   Read inside a QueryBoundary, which waits for the answers.
*/
const UserAdmin: Component = () => {
    const users = suspending(useAccessUsers());
    const groups = suspending(useAccessGroups());
    const roles = suspending(useRoles());

    const [filter, setFilter] = createSignal("");
    const [openId, setOpenId] = createSignal<Uuid>();
    const [isAdding, setIsAdding] = createSignal(false);

    const shown = createMemo(
        () => {
            const term = latest(filter).trim().toLowerCase();
            const all = users.data ?? [];

            return term ? all.filter(u => matches(u, term)) : all;
        },
        { lazy: true }
    );

    // a group somebody owns has no name here, and is not this screen's business: only that there is one
    const groupNames = (user: AccessUser) => {
        const all = groups.data ?? [];
        const names = all.filter(g => user.groupIds.includes(g.id)).map(g => g.name);
        const others = user.groupIds.filter(id => !all.some(g => g.id === id)).length;

        return others > 0
            ? [...names, others === 1 ? "somebody's group" : `${others} people's groups`]
            : names;
    };
    const roleNames = (user: AccessUser) =>
        (roles.data ?? []).filter(r => user.roleIds.includes(r.id)).map(r => r.name);

    return (
        <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-4 px-4">
            <PendingSignIns />

            <Section title="Users">
                <div class="my-2 flex flex-wrap items-center gap-3">
                    <SearchField
                        value={filter()}
                        placeholder="Find a user"
                        onInput={setFilter}
                        onClear={() => setFilter("")}
                        canClear={filter() !== ""}
                    />
                    <button
                        type="button"
                        class="btn btn-sm btn-primary btn-outline"
                        onClick={() => setIsAdding(true)}
                    >
                        Add a user
                    </button>
                </div>

                <div class="overflow-x-auto">
                    <table class="table table-sm" aria-label="Users">
                        <thead>
                            <tr>
                                <th scope="col">Name</th>
                                <th scope="col">Can see</th>
                                <th scope="col">Can do</th>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={shown()} keyed={u => u.id}>
                                {user => (
                                    <tr class={{ "text-muted": !!user().disabledAt }}>
                                        <th scope="row" class="font-normal">
                                            <button
                                                type="button"
                                                class="link text-left"
                                                onClick={() => setOpenId(user().id)}
                                            >
                                                {user().name}
                                            </button>
                                            <Show when={user().isPrimaryAdmin}>
                                                <span class="badge badge-sm ml-2">
                                                    primary admin
                                                </span>
                                            </Show>
                                            <Show when={user().disabledAt}>
                                                <span class="badge badge-sm ml-2">disabled</span>
                                            </Show>
                                            <span class="block text-xs text-muted">
                                                {user().email}
                                                {user().invitedBy
                                                    ? `, invited by ${user().invitedBy?.name}`
                                                    : ""}
                                            </span>
                                        </th>
                                        <td>{groupNames(user()).join(", ") || "nothing"}</td>
                                        <td>{roleNames(user()).join(", ")}</td>
                                    </tr>
                                )}
                            </For>
                        </tbody>
                    </table>
                </div>

                <Show when={shown().length === 0}>
                    <p class="text-sm text-muted">Nobody matches that.</p>
                </Show>
            </Section>

            {/* on to the new user, who needs a link next */}
            <Show when={isAdding()}>
                <CreateUserDialog
                    onCreated={id => {
                        setIsAdding(false);
                        setOpenId(id);
                    }}
                    onClose={() => setIsAdding(false)}
                />
            </Show>

            <Show when={openId()} keyed>
                {id => <UserDialog id={id} onClose={() => setOpenId(undefined)} />}
            </Show>
        </div>
    );
};

export default UserAdmin;
