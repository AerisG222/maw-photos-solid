import { Component, For, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useTurnOffShareLink } from "../../_contexts/api/sharing";
import { ShareLink, describeLinkState } from "../../_models/ShareLink";
import { MediaViewGrid } from "../../_models/MediaView";
import { plural } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { formatDate, formatMoment } from "../../_models/utils/DateUtils";
import { categoryViewLink } from "../../category/_routeTree";
import { buildViewOnlyLink } from "../../link-viewer/viewOnlyLink";

import Checkbox from "../../_components/input/Checkbox";
import CopyField from "../../_components/input/CopyField";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import RouteLink from "../../_router/RouteLink";
import LinkDialog from "./LinkDialog";
import LinkPeopleDialog from "./LinkPeopleDialog";
import { explain } from "./_explain";

const nameOf = (link: ShareLink) => link.label ?? `made ${formatDate(link.created)}`;

interface Props {
    links: ShareLink[];
    // which category each is to, where they are not all to one
    showCategory?: boolean;
}

// view only links, to copy, change and turn off, and who joined by them. Those that are off are
// only counted out of the way
const LinkList: Component<Props> = props => {
    const turnOff = useTurnOffShareLink();
    const [changing, setChanging] = createSignal<ShareLink>();
    const [turningOff, setTurningOff] = createSignal<ShareLink>();
    const [removeJoined, setRemoveJoined] = createSignal(false);
    // by id, as moving somebody changes it
    const [showingId, setShowingId] = createSignal<Uuid>();
    const showing = () => props.links.find(l => l.id === showingId());

    const on = () => props.links.filter(l => l.state !== "off");
    const off = () => props.links.filter(l => l.state === "off");

    const close = () => {
        turnOff.reset();
        setTurningOff(undefined);
        setRemoveJoined(false);
    };

    return (
        <>
            <ul class="flex flex-col" aria-label="Links">
                <For each={on()} keyed={l => l.id}>
                    {link => (
                        <li
                            aria-label={nameOf(link())}
                            class="flex flex-col gap-2 border-b border-base-300 py-3 last:border-b-0"
                        >
                            <Details link={link()} showCategory={props.showCategory} />
                            <Show
                                when={link().token}
                                fallback={
                                    <p class="text-sm text-muted">
                                        It still works, but can not be copied again. Make another if
                                        you need to send it.
                                    </p>
                                }
                            >
                                {token => (
                                    <CopyField
                                        label={`Link: ${nameOf(link())}`}
                                        value={buildViewOnlyLink(token())}
                                    />
                                )}
                            </Show>
                            <div class="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    class="btn btn-xs btn-outline"
                                    aria-label={`Change: ${nameOf(link())}`}
                                    onClick={() => setChanging(link())}
                                >
                                    <span
                                        class="icon-sm icon-[ic--round-edit]"
                                        aria-hidden="true"
                                    />
                                    Change
                                </button>
                                <button
                                    type="button"
                                    class="btn btn-xs btn-error btn-outline"
                                    aria-label={`Turn off: ${nameOf(link())}`}
                                    onClick={() => setTurningOff(link())}
                                >
                                    <span
                                        class="icon-sm icon-[ic--round-link-off]"
                                        aria-hidden="true"
                                    />
                                    Turn off
                                </button>
                                <PeopleButton link={link()} onShow={setShowingId} />
                            </div>
                        </li>
                    )}
                </For>
            </ul>

            <Show when={off().length > 0}>
                <details class="mt-2">
                    <summary class="cursor-pointer text-sm">
                        {plural(off().length, "link")} turned off
                    </summary>
                    <ul class="flex flex-col" aria-label="Turned off">
                        <For each={off()} keyed={l => l.id}>
                            {link => (
                                <li class="border-b border-base-300 py-2 last:border-b-0">
                                    <Details link={link()} showCategory={props.showCategory} />
                                    <PeopleButton link={link()} onShow={setShowingId} />
                                </li>
                            )}
                        </For>
                    </ul>
                </details>
            </Show>

            <Show when={changing()} keyed>
                {link => <LinkDialog link={link} onClose={() => setChanging(undefined)} />}
            </Show>

            <Show when={showing()}>
                {link => <LinkPeopleDialog link={link()} onClose={() => setShowingId(undefined)} />}
            </Show>

            <ConfirmDialog
                open={!!turningOff()}
                title="Turn off this link?"
                confirmLabel="Turn off"
                destructive
                pending={turnOff.isPending}
                error={turnOff.error ? explain(turnOff.error) : undefined}
                onConfirm={() =>
                    afterSuccess(
                        turnOff.mutate({ id: turningOff()!.id, removeJoined: removeJoined() }),
                        close
                    )
                }
                onCancel={close}
            >
                It stops working for everybody who has it, at once and for good. You can make a new
                one. Photos somebody has just looked at may stay in their browser for up to an hour.
                <Show when={turningOff()?.joinedCount}>
                    {count => (
                        <>
                            <span class="mt-2 block">
                                {plural(count(), "person", "people")} joined by it, and will keep
                                access unless you remove them.
                            </span>
                            <Checkbox
                                name="remove-joined"
                                title="Remove those who joined as well"
                                isSelected={removeJoined()}
                                onChange={setRemoveJoined}
                            />
                        </>
                    )}
                </Show>
            </ConfirmDialog>
        </>
    );
};

const PeopleButton: Component<{ link: ShareLink; onShow: (id: Uuid) => void }> = props => (
    <Show when={props.link.joinedCount > 0}>
        <button
            type="button"
            class="btn btn-xs btn-outline"
            aria-label={`${plural(props.link.joinedCount, "person", "people")} joined: ${nameOf(props.link)}`}
            onClick={() => props.onShow(props.link.id)}
        >
            <span class="icon-sm icon-[ic--round-group]" aria-hidden="true" />
            {plural(props.link.joinedCount, "person", "people")} joined
        </button>
    </Show>
);

const Details: Component<{ link: ShareLink; showCategory: boolean | undefined }> = props => {
    const [auth] = useContext(AuthContext);

    return (
        <div>
            <Show when={props.showCategory}>
                <RouteLink
                    class="link block"
                    link={categoryViewLink(
                        MediaViewGrid,
                        String(props.link.categoryYear),
                        props.link.categorySlug
                    )}
                >
                    {props.link.categoryName}
                </RouteLink>
            </Show>
            <Show when={props.link.label}>
                <span class="block">{props.link.label}</span>
            </Show>
            <span class="block text-xs text-muted">
                {describeLinkState(props.link, formatMoment)}
                {", "}
                {props.link.lastUsed
                    ? `last opened ${formatMoment(props.link.lastUsed)}`
                    : "never opened"}
                {props.link.canJoin && props.link.state !== "off" ? ", people can join" : ""}
                {`, made ${formatDate(props.link.created)}`}
                {props.link.createdBy === auth.accountStatus?.id
                    ? ""
                    : ` by ${props.link.createdByName}`}
            </span>
        </div>
    );
};

export default LinkList;
