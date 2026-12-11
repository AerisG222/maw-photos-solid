import { Component, Show, createSignal } from "solid-js";

import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { ApiError, describeError } from "../../_contexts/api/ApiError";
import { useMergePlaces } from "../../_contexts/api/places";
import { Place } from "../../_models/Place";

import Dialog from "../../_components/overlay/Dialog";
import RadioGroup from "../../_components/input/RadioGroup";
import PlacePicker from "./PlacePicker";

// which way the merge runs: whether the place the dialog was opened on survives, or is the one deleted
export type MergeDirection = "into-this" | "into-other";

interface Props {
    // the place the dialog was opened on - the one being looked at
    place: Place | undefined;
    onClose: () => void;
    // after a merge, with the place that survived and the one deleted - so a page
    // showing the deleted one can go to where it went
    onMerged?: (survivor: Place, removed: Place) => void;
}

/*
   Folds one place into another of the same kind, deleting it.

   The more useful of the two corrections, including where a move looks like the
   answer: a town the geocoder filed twice - once with its state and once without
   - is two places, and moving one under the other's parent leaves two of them
   sitting side by side. Merging consolidates them, and the emptied place drops
   out of every listing on its own, because a place with nothing visible in it is
   never listed.

   It runs either way. Opened on the place that should survive, the duplicate is
   picked and folded in. But the duplicate is as often the one being looked at -
   having just seen what is in it - and then it is this place that goes into the
   one picked, the way a move sends this place somewhere else. Either way the
   picker is restricted only to a shared kind, which is the one rule the API
   enforces, and the place picked stays picked when the direction changes.
*/
const PlaceMergeDialog: Component<Props> = props => {
    const mergePlacesMutation = useMergePlaces();
    const [direction, setDirection] = createSignal<MergeDirection>("into-this");
    const [other, setOther] = createSignal<Place>();

    const close = () => {
        setDirection("into-this");
        setOther(undefined);
        mergePlacesMutation.reset();
        props.onClose();
    };

    // the place that remains, and the one folded into it and deleted
    const roles = (): { survivor: Place; removed: Place } | undefined => {
        const place = props.place;
        const picked = other();

        if (!place || !picked) {
            return undefined;
        }

        return direction() === "into-this"
            ? { survivor: place, removed: picked }
            : { survivor: picked, removed: place };
    };

    const submit = () => {
        const merging = roles();
        // read now, in the click: the answer arrives outside anything Solid tracks
        const onMerged = props.onMerged;

        if (merging && !mergePlacesMutation.isPending) {
            const saving = mergePlacesMutation.mutate({
                placeId: merging.survivor.id,
                sourceId: merging.removed.id
            });

            // in this order: the dialog closes, then the page moves on if it has to
            afterSuccess(saving, close);
            afterSuccess(saving, () => onMerged?.(merging.survivor, merging.removed));
        }
    };

    const errorMessage = () => {
        const error = mergePlacesMutation.error;

        if (!error) {
            return undefined;
        }

        if (error instanceof ApiError && error.status === 400) {
            return "Those places could not be merged - both have to be the same kind, and a place cannot be merged into itself.";
        }

        return describeError(error);
    };

    const name = () => props.place?.name ?? "";

    return (
        <Dialog
            open={!!props.place}
            title={`Merge ${name()}`}
            error={errorMessage()}
            onClose={close}
            actions={
                <button
                    class="btn btn-sm btn-error"
                    disabled={!roles() || mergePlacesMutation.isPending}
                    onClick={submit}
                >
                    Merge
                </button>
            }
        >
            <RadioGroup<MergeDirection>
                title="Direction"
                groupName="place-merge-direction"
                itemArray={[
                    { id: "into-this", name: `Merge another place into ${name()}` },
                    { id: "into-other", name: `Merge ${name()} into another place` }
                ]}
                selectedValue={direction()}
                onChange={setDirection}
            />

            <p class="text-sm my-3">
                <Show
                    when={direction() === "into-this"}
                    fallback={
                        <>
                            <span class="font-bold">{name()}</span> is folded into the place picked
                            below and then deleted. Its media, its children and the geocoder's names
                            for it all move there, so the next time those coordinates are looked up
                            they resolve there too.
                        </>
                    }
                >
                    The place picked below is folded into <span class="font-bold">{name()}</span>{" "}
                    and then deleted. Its media, its children and the geocoder's names for it all
                    move here, so the next time those coordinates are looked up they resolve here
                    too.
                </Show>
            </p>

            <Show when={props.place}>
                <PlacePicker
                    kinds={[props.place!.kind]}
                    excludeIds={[props.place!.id]}
                    selected={other()}
                    onSelect={setOther}
                />
            </Show>

            <Show when={roles()}>
                {merging => (
                    <p class="text-sm mt-3">
                        <span class="font-bold">{merging().removed.name}</span> will be deleted
                        <Show when={direction() === "into-other"}>
                            , and this page will move to{" "}
                            <span class="font-bold">{merging().survivor.name}</span>
                        </Show>
                        .
                    </p>
                )}
            </Show>
        </Dialog>
    );
};

export default PlaceMergeDialog;
