import { Component, createSignal, createUniqueId, onCleanup, Show, useContext } from "solid-js";

import { GpsOverride, copyGps, isValidLatLng, parseGps } from "../../_models/utils/GpsUtils";
import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { MediaContext } from "../../_contexts/api/MediaContext";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
    requestMoveNext: () => void;
}

const MetadataEditorCard: Component<Props> = props => {
    const { gpsQuery, setGpsOverrideMutation, clearGpsOverrideMutation } = useContext(MediaContext); // todo: add to service
    // eslint-disable-next-line solid/reactivity -- an accessor handed to a query factory, which reads it inside its own tracked options
    const gps = gpsQuery(() => props.activeMedia!.id);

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

    const cancel = (evt: Event) => {
        evt.preventDefault();

        setOverride(stored());
    };

    const save = async (evt: Event) => {
        evt.preventDefault();

        if (props.activeMedia && isValidLatLng(override().lat) && isValidLatLng(override().lng)) {
            const req = {
                mediaId: props.activeMedia.id,
                latitude: parseFloat(override().lat!),
                longitude: parseFloat(override().lng!)
            };

            await setGpsOverrideMutation.mutate(req);
        }
    };

    // back to the coordinate the file recorded, which is what is then shown
    const clearOverride = async (evt: Event) => {
        evt.preventDefault();

        if (props.activeMedia) {
            await clearGpsOverrideMutation.mutate(props.activeMedia.id);

            setOverride({ lat: undefined, lng: undefined });
        }
    };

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

    const copy = async (evt: Event, which: "recorded" | "override", gps: GpsCoordinate) => {
        evt.preventDefault();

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

    const saveAndMoveNext = async (evt: Event) => {
        await save(evt);
        props.requestMoveNext();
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
        <Show when={gps.isSuccess}>
            <form>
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
                            value={gps.data?.recorded?.latitude ?? ""}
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
                            value={gps.data?.recorded?.longitude ?? ""}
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
                            class={[
                                "btn btn-sm btn-outline w-full",
                                { "btn-disabled": !gps.data?.recorded }
                            ]}
                            title="Copy the recorded location as latitude,longitude"
                            onClick={evt => {
                                const recorded = gps.data?.recorded;

                                if (recorded) {
                                    void copy(evt, "recorded", recorded);
                                }
                            }}
                            disabled={!gps.data?.recorded}
                        >
                            {copyLabel("recorded")}
                        </button>
                    </div>
                    <div>
                        <button
                            class={[
                                "btn btn-sm btn-outline w-full",
                                { "btn-disabled": !overrideToCopy() }
                            ]}
                            title="Copy the override as latitude,longitude"
                            onClick={evt => {
                                const ov = overrideToCopy();

                                if (ov) {
                                    void copy(evt, "override", ov);
                                }
                            }}
                            disabled={!overrideToCopy()}
                        >
                            {copyLabel("override")}
                        </button>
                    </div>

                    <div>
                        <button class="btn btn-sm btn-outline btn-error w-full" onClick={cancel}>
                            Cancel
                        </button>
                    </div>
                    <div>
                        <button
                            class={["btn btn-sm btn-outline w-full", getButtonClass()]}
                            onClick={save}
                            disabled={!isOverrideValid()}
                        >
                            Save
                        </button>
                    </div>
                    <div>
                        <button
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
            </form>
        </Show>
    );
};

export default MetadataEditorCard;
