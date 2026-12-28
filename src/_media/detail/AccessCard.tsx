import { Component, createSignal, For, Show, createMemo, createEffect, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { suspending } from "../../_contexts/api/_queryHooks";
import { describeError } from "../../_contexts/api/ApiError";
import {
    useClearMediaGroups,
    useMediaGroups,
    useRestrictableGroups,
    useSetMediaGroups
} from "../../_contexts/api/media";
import {
    describeRestrictionProblem,
    getRestrictionProblems
} from "../../_models/MediaRestrictionProblem";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import {
    AdminGroup,
    excludesAdmin,
    findAdminGroupId,
    groupNames,
    sameGroups
} from "../access/_restriction";

import Loading from "../../_components/loading/Loading";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import QueryBoundary from "../../_components/state/QueryBoundary";
import GroupPicker from "../access/GroupPicker";

interface Props {
    // whose groups are offered to its owner
    activeCategory?: Category | undefined;
    activeMedia: Media | undefined;
}

/*
   Who may see the photograph on screen, when that is fewer people than its
   category is shared with.

   A card of its own rather than another row in the Metadata Editor: that card
   is about the file - where it was taken - and this is about the audience. It
   follows the same pattern otherwise, so Save, Cancel and a separate button to
   remove the restriction, in the places the GPS override has them.
*/
const AccessCard: Component<Props> = props => {
    const [auth] = useContext(AuthContext);
    const setMediaGroupsMutation = useSetMediaGroups();
    const clearMediaGroupsMutation = useClearMediaGroups();

    /*
       Both read plainly - undefined until they land - by what is ticked, which
       keeps what it has while an answer is on its way; read through `suspending`
       by what is drawn, so the form waits under the boundary below, and a
       failure throws to it.
    */
    const allGroups = useRestrictableGroups(() => props.activeCategory?.id);
    const groups = suspending(allGroups);
    const restriction = useMediaGroups(() => props.activeMedia?.id);
    const shown = suspending(restriction);

    const [isConfirmingLockout, setIsConfirmingLockout] = createSignal(false);

    const stored = () => restriction.data ?? [];
    const isRestricted = () => stored().length > 0;

    /*
       Keyed on a memo of the id, not the media object: favoriting swaps in a
       patched copy of the same photo, which is not a different photo.
    */
    const mediaId = createMemo(() => props.activeMedia?.id);

    // a memo, so the groups being asked for again does not put the ticks back
    const adminGroupId = createMemo(() => findAdminGroupId(allGroups.data));
    const adminOnly = () => {
        const id = adminGroupId();

        return id ? [id] : [];
    };

    // what is stored, as the boxes start: see `selected`
    const initialSelection = () => (isRestricted() ? [...stored()] : adminOnly());

    /*
       What is ticked: what is stored, edited by ticking. Back to what is stored
       whenever that changes - a different photo, or a save landing - and kept
       as it is while an answer is on its way. An unrestricted photo starts
       with the admin group ticked, since the first thing a restriction should
       not do is hide the photo from the person setting it.

       The photo is read for itself: between two unrestricted photos the
       stored answer reconciles to the same empty list and says nothing has
       changed, and what was ticked for one stayed ticked for the next.
    */
    const [selected, setSelected] = createSignal<Uuid[]>(prev => {
        void mediaId();

        return restriction.data ? initialSelection() : (prev ?? adminOnly());
    });

    const reset = () => setSelected(initialSelection());

    // a refusal belongs to the photo it was for, not to the next one

    createEffect(
        mediaId,
        () => {
            setMediaGroupsMutation.reset();
            clearMediaGroupsMutation.reset();
        },
        { defer: true }
    );

    const isDirty = () => !sameGroups(selected(), stored());
    const isPending = () => setMediaGroupsMutation.isPending || clearMediaGroupsMutation.isPending;
    const canSave = () => selected().length > 0 && isDirty() && !isPending();

    const apply = () => {
        const media = props.activeMedia;

        setIsConfirmingLockout(false);

        if (media) {
            clearMediaGroupsMutation.reset();
            void setMediaGroupsMutation.mutate({ mediaId: media.id, groups: selected() });
        }
    };

    const save = (evt: Event) => {
        evt.preventDefault();

        if (auth.accountStatus?.isAdmin && excludesAdmin(selected(), adminGroupId())) {
            setIsConfirmingLockout(true);
        } else {
            apply();
        }
    };

    const cancel = (evt: Event) => {
        evt.preventDefault();

        setMediaGroupsMutation.reset();
        reset();
    };

    const removeRestriction = (evt: Event) => {
        evt.preventDefault();

        const media = props.activeMedia;

        if (media) {
            setMediaGroupsMutation.reset();
            void clearMediaGroupsMutation.mutate(media.id);
        }
    };

    const problems = () => getRestrictionProblems(setMediaGroupsMutation.error);

    const otherError = () => {
        const error = setMediaGroupsMutation.error ?? clearMediaGroupsMutation.error;

        return error && problems().length === 0 ? describeError(error) : undefined;
    };

    return (
        // keyed by the photo, so stepping to one not asked about yet brings the dots back
        <QueryBoundary
            errorTitle="Could not load who may see this photo"
            skeleton={<Loading />}
            on={mediaId()}
        >
            <form>
                <p class="text-sm">
                    <Show
                        when={(shown.data ?? []).length > 0}
                        fallback="Not restricted - everyone who can see its category can see it."
                    >
                        Restricted to{" "}
                        <strong>{groupNames(stored(), groups.data).join(", ")}</strong>, where its
                        category is shared with them.
                    </Show>
                </p>

                <div class="mt-2">
                    <GroupPicker
                        groups={groups.data}
                        selected={selected()}
                        onChange={setSelected}
                    />
                </div>

                <div class="grid grid-cols-3 gap-2 mt-2">
                    {/* Enter presses a form's first submit button: that has to be Save, not this */}
                    <button
                        type="button"
                        class="btn btn-sm btn-outline btn-error w-full"
                        onClick={cancel}
                    >
                        Cancel
                    </button>
                    <button
                        class={[
                            "btn btn-sm btn-outline w-full",
                            { "btn-primary": canSave(), "btn-disabled": !canSave() }
                        ]}
                        disabled={!canSave()}
                        onClick={save}
                    >
                        {isRestricted() ? "Save" : "Restrict"}
                    </button>
                    <button
                        type="button"
                        class={[
                            "btn btn-sm btn-outline btn-error w-full",
                            { "btn-disabled": !isRestricted() }
                        ]}
                        disabled={!isRestricted() || isPending()}
                        onClick={removeRestriction}
                    >
                        Unrestrict
                    </button>
                </div>

                <Show when={problems().length > 0}>
                    <ul class="text-sm text-error mt-2">
                        <For each={problems()}>
                            {problem => <li>{describeRestrictionProblem(problem)}</li>}
                        </For>
                    </ul>
                </Show>

                <Show when={otherError()}>
                    <p class="text-sm text-error mt-2">{otherError()}</p>
                </Show>

                <p class="text-xs text-muted mt-2">
                    Anyone who has already viewed it may keep a copy in their browser for up to a
                    week.
                </p>
            </form>

            <ConfirmDialog
                open={isConfirmingLockout()}
                title="Hide from Admins?"
                confirmLabel="Restrict"
                destructive
                onConfirm={apply}
                onCancel={() => setIsConfirmingLockout(false)}
            >
                Without the {AdminGroup} group, you will only see this photo if you are in one of
                the groups you chose. If you are not, it will disappear from this category for you
                too. To change or remove the restriction later, find it under Restricted Photos in
                this category's bulk edit.
            </ConfirmDialog>
        </QueryBoundary>
    );
};

export default AccessCard;
