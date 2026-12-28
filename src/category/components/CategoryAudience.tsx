import { Component, For, Match, Show, Switch, createSignal, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import {
    useAskToShare,
    useKnownPeople,
    useSetCanContribute,
    useShareWithGroups,
    useShareWithPerson
} from "../../_contexts/api/sharing";
import {
    CategorySharing,
    ManagedCategory,
    SharingGroup,
    describeShare,
    isMine,
    nameOf
} from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { sharingGroupsRoute } from "../../sharing/_routeTree";

import { createSaved } from "../../_components/input/_createSaved";
import Section from "../../_components/layout/Section";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import RouteLink from "../../_router/RouteLink";
import PersonPicker from "../../sharing/components/PersonPicker";
import Problem from "../../sharing/components/Problem";
import { explain } from "../../sharing/components/_explain";

interface Props {
    category: ManagedCategory;
    sharing: CategorySharing;
}

// who is about to see it, or no longer to
interface Change {
    kind: "group" | "person";
    id: Uuid;
    name: string;
    share: boolean;
}

/*
   Who sees a category. Each change is asked about first: sharing cannot really be taken back,
   as people may keep what they have seen, and stopping may take it from somebody mid-look.
*/
const CategoryAudience: Component<Props> = props => {
    const [auth] = useContext(AuthContext);
    // settled, not suspending: the groups do not wait for it
    const people = useKnownPeople();
    const shareWithGroups = useShareWithGroups();
    const shareWithPerson = useShareWithPerson();
    const setCanContribute = useSetCanContribute();
    const askToShare = useAskToShare();

    const [change, setChange] = createSignal<Change>();

    const isOwned = () => !!props.category.ownerId;
    const groups = () => props.sharing.groups.filter(g => !g.isAdmin);
    const strangers = () =>
        (people.data ?? []).filter(
            p => p.id !== props.category.ownerId && !props.sharing.people.some(s => s.id === p.id)
        );
    const isPending = () =>
        shareWithGroups.isPending ||
        shareWithPerson.isPending ||
        setCanContribute.isPending ||
        askToShare.isPending;

    const whose = (group: SharingGroup) => {
        if (isMine(group, auth.accountStatus)) {
            return "your group";
        }

        return group.ownerId ? `${group.ownerName ?? "somebody"}'s group` : "one of the site's";
    };

    const close = () => {
        shareWithGroups.reset();
        shareWithPerson.reset();
        setChange(undefined);
    };

    const apply = () => {
        const { kind, id, share } = change()!;
        const category = props.category.id;
        // the whole list, the admins' group included: from an admin, leaving that out removes it
        const shared = props.sharing.groups.filter(g => g.isShared).map(g => g.id);

        afterSuccess<unknown>(
            kind === "person"
                ? shareWithPerson.mutate({ id: category, userId: id, share })
                : shareWithGroups.mutate({
                      id: category,
                      groups: share ? [...shared, id] : shared.filter(g => g !== id)
                  }),
            close
        );
    };

    const refusal = () => shareWithGroups.error ?? shareWithPerson.error;

    // what went wrong is shown below
    const contribute = (group: SharingGroup, canContribute: boolean) => {
        askToShare.reset();

        return setCanContribute.mutate({
            id: props.category.id,
            groupId: group.id,
            canContribute
        });
    };

    const ask = (group: SharingGroup, wanted: boolean) => {
        setCanContribute.reset();
        askToShare
            .mutate({ id: props.category.id, groupId: group.id, ask: wanted })
            .catch(() => undefined);
    };

    return (
        <Section title="Who can see it">
            <p class="my-2 text-sm text-muted">
                {isMine(props.category, auth.accountStatus)
                    ? "You always can, and so can the site's admins, whoever else you choose."
                    : "Its owner always can, and so can the site's admins."}
            </p>

            <h3 class="head3">Groups</h3>
            <Show
                when={groups().length > 0}
                fallback={
                    <p class="text-sm">
                        You have no groups yet.{" "}
                        <RouteLink class="link" link={linkOptions({ to: sharingGroupsRoute.to })}>
                            Make one
                        </RouteLink>
                        , with the people who should see this in it.
                    </p>
                }
            >
                <ul class="flex flex-col" aria-label="Groups">
                    <For each={groups()} keyed={g => g.id}>
                        {group => (
                            <li
                                aria-label={group().name}
                                class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-base-300 py-2 last:border-b-0"
                            >
                                <div class="min-w-0 grow">
                                    {group().name}
                                    <span class="block text-xs text-muted">
                                        {whose(group())}
                                        <Switch>
                                            <Match when={group().isShared}>, can see it</Match>
                                            <Match when={group().request === "waiting"}>
                                                , waiting for an admin to agree
                                            </Match>
                                            <Match when={group().request === "declined"}>
                                                , declined by an admin
                                            </Match>
                                        </Switch>
                                    </span>
                                </div>

                                <Show when={group().isShared && isOwned()}>
                                    <ContributeBox
                                        group={group()}
                                        disabled={isPending()}
                                        save={can => contribute(group(), can)}
                                    />
                                </Show>

                                <GroupButton
                                    group={group()}
                                    disabled={isPending()}
                                    onShare={share =>
                                        setChange({
                                            kind: "group",
                                            id: group().id,
                                            name: group().name,
                                            share
                                        })
                                    }
                                    onAsk={wanted => ask(group(), wanted)}
                                />
                            </li>
                        )}
                    </For>
                </ul>
                <Show when={isOwned()}>
                    <p class="mt-1 text-sm text-muted">
                        Photos added by a group wait for you: nobody else sees them until you
                        approve them.
                    </p>
                </Show>
            </Show>
            <Problem error={setCanContribute.error ?? askToShare.error} />

            {/* the library is shared with groups only */}
            <Show when={isOwned()}>
                <h3 class="head3 mt-4">People</h3>
                <p class="text-sm text-muted">For one person, rather than everybody in a group.</p>
                <ul class="flex flex-col" aria-label="People">
                    <For each={props.sharing.people} keyed={p => p.id}>
                        {person => (
                            <li class="flex items-center gap-4 border-b border-base-300 py-2 last:border-b-0">
                                <span class="min-w-0 grow">{nameOf(person())}</span>
                                <button
                                    type="button"
                                    class="btn btn-xs btn-error btn-outline"
                                    aria-label={`Stop sharing with ${nameOf(person())}`}
                                    disabled={isPending()}
                                    onClick={() =>
                                        setChange({
                                            kind: "person",
                                            id: person().id,
                                            name: nameOf(person()),
                                            share: false
                                        })
                                    }
                                >
                                    <span
                                        class="icon-sm icon-[ic--round-person-remove]"
                                        aria-hidden="true"
                                    />
                                    Stop sharing
                                </button>
                            </li>
                        )}
                    </For>
                </ul>
                <PersonPicker
                    label="Share with"
                    action="Share"
                    people={strangers()}
                    disabled={isPending()}
                    onPick={person =>
                        setChange({
                            kind: "person",
                            id: person.id,
                            name: nameOf(person),
                            share: true
                        })
                    }
                />
            </Show>

            <ConfirmDialog
                open={!!change()}
                title={
                    change()?.share
                        ? `Share with ${change()?.name}?`
                        : `Stop sharing with ${change()?.name ?? ""}?`
                }
                confirmLabel={change()?.share ? "Share" : "Stop sharing"}
                destructive={!change()?.share}
                pending={shareWithGroups.isPending || shareWithPerson.isPending}
                error={refusal() ? explain(refusal()) : undefined}
                onConfirm={apply}
                onCancel={close}
            >
                {change()?.share
                    ? describeShare(change()!.name, props.category, props.sharing)
                    : `${change()?.name ?? ""} will no longer see it, unless they can some other way. Their browser may keep photos they have already looked at for up to a week.`}
            </ConfirmDialog>
        </Section>
    );
};

const ContributeBox: Component<{
    group: SharingGroup;
    disabled: boolean;
    save: (canContribute: boolean) => Promise<unknown>;
}> = props => {
    const [canContribute, change] = createSaved(
        () => props.group.canContribute,
        value => props.save(value)
    );

    return (
        <label class="flex cursor-pointer items-center gap-2 text-sm">
            <input
                type="checkbox"
                class="checkbox checkbox-sm"
                checked={canContribute()}
                disabled={props.disabled}
                onChange={evt => change(evt.currentTarget.checked)}
            />
            may add photos
        </label>
    );
};

const GroupButton: Component<{
    group: SharingGroup;
    disabled: boolean;
    onShare: (share: boolean) => void;
    onAsk: (wanted: boolean) => void;
}> = props => {
    const isWaiting = () => props.group.request === "waiting";

    const label = () => {
        if (props.group.isShared) {
            return "Stop sharing";
        }

        if (!props.group.needsReview) {
            return "Share";
        }

        if (isWaiting()) {
            return "Stop asking";
        }

        return props.group.request === "declined" ? "Ask again" : "Ask to share";
    };

    // whole class names, as only those written out are built
    const icon = () => {
        if (props.group.isShared) {
            return "icon-[ic--round-group-remove]";
        }

        if (!props.group.needsReview) {
            return "icon-[ic--round-group-add]";
        }

        // asking gives nobody access yet, and neither does taking it back remove any
        return isWaiting() ? "icon-[ic--round-undo]" : "icon-[ic--round-send]";
    };

    const press = () => {
        if (props.group.isShared || !props.group.needsReview) {
            props.onShare(!props.group.isShared);
        } else {
            props.onAsk(!isWaiting());
        }
    };

    return (
        <button
            type="button"
            class={[
                "btn btn-xs btn-outline",
                {
                    "btn-error": props.group.isShared,
                    "btn-success": !props.group.isShared && !isWaiting()
                }
            ]}
            aria-label={`${label()}: ${props.group.name}`}
            disabled={props.disabled}
            onClick={press}
        >
            <span class={["icon-sm", icon()]} aria-hidden="true" />
            {label()}
        </button>
    );
};

export default CategoryAudience;
