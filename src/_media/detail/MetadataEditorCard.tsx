import {
    Component,
    Show,
    createEffect,
    createMemo,
    createSignal,
    createUniqueId,
    onCleanup
} from "solid-js";

import { GpsOverride, copyGps, isValidLatLng, parseGps } from "../../_models/utils/GpsUtils";
import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { describeError } from "../../_contexts/api/ApiError";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useClearGpsOverride, useGps, useSetGpsOverride } from "../../_contexts/api/media";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { suspending } from "../../_contexts/api/_queryHooks";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
    requestMoveNext: () => void;
}

const MetadataEditorCard: Component<Props> = props => {
    const setGpsOverrideMutation = useSetGpsOverride();
    const clearGpsOverrideMutation = useClearGpsOverride();
    const mediaId = () => props.activeMedia!.id;
    const gps = useGps(mediaId);
    /*
       What the form shows, read under the boundary below: the first answer
       waits there. The boxes' own state reads `gps`, which is undefined until
       then, so it starts from what is stored once that lands.
    */
    const loaded = suspending(gps);

    // the override as stored, in the boxes' terms
    const stored = (): GpsOverride => {
        const ov = gps.data?.override;

        return ov
            ? { lat: ov.latitude?.toString(), lng: ov.longitude?.toString() }
            : { lat: undefined, lng: undefined };
    };

    /*
       What is in the boxes: what is stored, edited by typing or a paste. Back
       to what is stored on stepping to another photo and whenever that changes
       - its answer arriving, or a save.
    */
    const [override, setOverride] = createSignal<GpsOverride>(() => {
        /*
           The photo, read for itself: between two photos that both have no
           override, the stored answer reconciles to the same nothing and says
           nothing has changed - and what was typed for one stayed for the next.
        */
        void props.activeMedia?.id;

        return stored();
    });

    const onPaste = (evt: ClipboardEvent) => {
        const clipboardData = evt.clipboardData;
        const pastedText = clipboardData?.getData("text");

        if (pastedText) {
            const latLng = parseGps(pastedText);

            if (latLng) {
                evt.preventDefault();

                setOverride({
                    lat: latLng.latitude?.toString(),
                    lng: latLng.longitude?.toString()
                });
            }
        }
    };

    const cancel = () => {
        setGpsOverrideMutation.reset();
        clearGpsOverrideMutation.reset();
        setOverride(stored());
    };

    // a refusal belongs to the photo it was about
    createEffect(
        createMemo(() => props.activeMedia?.id),
        () => {
            setGpsOverrideMutation.reset();
            clearGpsOverrideMutation.reset();
        },
        { defer: true }
    );

    // the save under way, or nothing where there is nothing fit to save
    const save = () => {
        if (props.activeMedia && isOverrideValid()) {
            const req = {
                mediaId: props.activeMedia.id,
                latitude: parseFloat(override().lat!),
                longitude: parseFloat(override().lng!)
            };

            clearGpsOverrideMutation.reset();

            return setGpsOverrideMutation.mutate(req);
        }

        return undefined;
    };

    const onSubmit = (evt: Event) => {
        evt.preventDefault();

        void save();
    };

    // back to the coordinate the file recorded, which is what is then shown
    const clearOverride = () => {
        if (props.activeMedia) {
            setGpsOverrideMutation.reset();
            afterSuccess(clearGpsOverrideMutation.mutate(props.activeMedia.id), () =>
                setOverride({ lat: undefined, lng: undefined })
            );
        }
    };

    const saveError = () => setGpsOverrideMutation.error ?? clearGpsOverrideMutation.error;

    const hasOverride = () => !!gps.data?.override;

    // what is in the override boxes, saved or not, so a pasted location can be passed along too
    const overrideToCopy = (): GpsCoordinate | undefined =>
        isOverrideValid()
            ? { latitude: parseFloat(override().lat!), longitude: parseFloat(override().lng!) }
            : undefined;

    // which copy button last answered, and how - shown on it for a moment
    const [copyResult, setCopyResult] = createSignal<{
        which: "recorded" | "override";
        copied: boolean;
    }>();
    let copyResultTimer: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => clearTimeout(copyResultTimer));

    const copy = async (which: "recorded" | "override", gps: GpsCoordinate) => {
        const copied = await copyGps(gps);

        setCopyResult({ which, copied });
        clearTimeout(copyResultTimer);
        copyResultTimer = setTimeout(() => setCopyResult(undefined), 1500);
    };

    const copyLabel = (which: "recorded" | "override") => {
        const result = copyResult();

        if (result?.which !== which) {
            return "Copy";
        }

        return result.copied ? "Copied" : "Copy Failed";
    };

    // only once saved: moving on from a refusal would leave it unseen
    const saveAndMoveNext = () => {
        const saving = save();

        if (saving) {
            // eslint-disable-next-line solid/reactivity -- runs once the save has landed, not a tracked read
            afterSuccess(saving, () => props.requestMoveNext());
        }
    };

    const isOverrideValid = () => {
        return isValidLatLng(override().lat) && isValidLatLng(override().lng);
    };

    /*
       Something typed that is not a number. Said with aria-invalid, which daisyUI's
       `validator` colors from and a screen reader announces, and explained by the
       hint beneath, which shows only then. Empty is not invalid: nothing is
       overridden until both boxes hold a number.
    */
    const isInvalid = (val: string | undefined) =>
        !!val && !isValidLatLng(val) ? "true" : "false";
    const latHint = createUniqueId();
    const lngHint = createUniqueId();

    const getButtonClass = () => {
        return {
            "btn-disabled": !isOverrideValid(),
            "btn-primary": isOverrideValid()
        };
    };

    return (
        <QueryBoundary
            errorTitle="Could not load this photo's location"
            skeleton={<Loading />}
            on={mediaId()}
        >
            {/* Save is the one submit button, so Enter in either box saves */}
            <form onSubmit={onSubmit}>
                <div class="grid grid-cols-3 grid-rows-5 gap-2">
                    <div>
                        <label class="label">Latitude</label>
                    </div>
                    <div>
                        <input
                            type="text"
                            class="input input-sm"
                            placeholder="Recorded"
                            aria-label="Recorded latitude"
                            value={loaded.data.recorded?.latitude ?? ""}
                            disabled
                        />
                    </div>
                    <div>
                        <input
                            type="text"
                            class="input input-sm validator"
                            placeholder="Override"
                            aria-label="Override latitude"
                            aria-invalid={isInvalid(override().lat)}
                            aria-describedby={latHint}
                            onPaste={onPaste}
                            value={override().lat ?? ""}
                            onInput={evt =>
                                setOverride(prev => ({
                                    lat: evt.currentTarget.value,
                                    lng: prev.lng
                                }))
                            }
                        />
                        <p id={latHint} class="validator-hint hidden">
                            A number, such as 41.69
                        </p>
                    </div>

                    <div>
                        <label class="label">Longitude</label>
                    </div>
                    <div>
                        <input
                            type="text"
                            class="input input-sm"
                            placeholder="Recorded"
                            aria-label="Recorded longitude"
                            value={loaded.data.recorded?.longitude ?? ""}
                            disabled
                        />
                    </div>
                    <div>
                        <input
                            type="text"
                            class="input input-sm validator"
                            placeholder="Override"
                            aria-label="Override longitude"
                            aria-invalid={isInvalid(override().lng)}
                            aria-describedby={lngHint}
                            onPaste={onPaste}
                            value={override().lng ?? ""}
                            onInput={evt =>
                                setOverride(prev => ({
                                    lat: prev.lat,
                                    lng: evt.currentTarget.value
                                }))
                            }
                        />
                        <p id={lngHint} class="validator-hint hidden">
                            A number, such as 41.69
                        </p>
                    </div>

                    {/* each under the column it copies, as latitude,longitude */}
                    <div class="col-start-2">
                        <button
                            type="button"
                            class={[
                                "btn btn-sm btn-outline w-full",
                                { "btn-disabled": !loaded.data.recorded }
                            ]}
                            title="Copy the recorded location as latitude,longitude"
                            onClick={() => {
                                const recorded = gps.data?.recorded;

                                if (recorded) {
                                    void copy("recorded", recorded);
                                }
                            }}
                            disabled={!loaded.data.recorded}
                        >
                            {copyLabel("recorded")}
                        </button>
                    </div>
                    <div>
                        <button
                            type="button"
                            class={[
                                "btn btn-sm btn-outline w-full",
                                { "btn-disabled": !overrideToCopy() }
                            ]}
                            title="Copy the override as latitude,longitude"
                            onClick={() => {
                                const ov = overrideToCopy();

                                if (ov) {
                                    void copy("override", ov);
                                }
                            }}
                            disabled={!overrideToCopy()}
                        >
                            {copyLabel("override")}
                        </button>
                    </div>

                    <div>
                        <button
                            type="button"
                            class="btn btn-sm btn-outline btn-error w-full"
                            onClick={cancel}
                        >
                            Cancel
                        </button>
                    </div>
                    <div>
                        <button
                            type="submit"
                            class={["btn btn-sm btn-outline w-full", getButtonClass()]}
                            disabled={!isOverrideValid()}
                        >
                            Save
                        </button>
                    </div>
                    <div>
                        <button
                            type="button"
                            class={["btn btn-sm btn-outline w-full", getButtonClass()]}
                            onClick={saveAndMoveNext}
                            disabled={!isOverrideValid()}
                        >
                            Save Move Next
                        </button>
                    </div>

                    {/* under the override column, as the thing it removes */}
                    <div class="col-start-3">
                        <button
                            type="button"
                            class={[
                                "btn btn-sm btn-outline btn-error w-full",
                                { "btn-disabled": !hasOverride() }
                            ]}
                            onClick={clearOverride}
                            disabled={!hasOverride() || clearGpsOverrideMutation.isPending}
                        >
                            Clear Override
                        </button>
                    </div>
                </div>

                <Show when={saveError()}>
                    <p class="text-sm text-error mt-2" role="alert">
                        That location could not be saved. {describeError(saveError())}
                    </p>
                </Show>
            </form>
        </QueryBoundary>
    );
};

export default MetadataEditorCard;
