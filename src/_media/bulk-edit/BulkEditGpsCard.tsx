import { Component, Show, createSignal } from "solid-js";

import { GpsOverride, isValidLatLng, parseGps } from "../../_models/utils/GpsUtils";
import { GpsCoordinate } from "../../_models/GpsCoordinate";

import SelectionScope from "./SelectionScope";

interface Props {
    onSave: (gps: GpsCoordinate) => void;
    onClearOverride: () => void;
    // how many photos a save or a clear would touch - nothing selected, nothing to clear
    selectedCount: number;
    // why the last edit was not saved
    message?: string | undefined;
}

const BulkEditGpsCard: Component<Props> = props => {
    const [override, setOverride] = createSignal<GpsOverride>({ lat: undefined, lng: undefined });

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

    const isOverrideValid = () => {
        return isValidLatLng(override().lat) && isValidLatLng(override().lng);
    };

    const getValidationClass = (val: string | undefined) => {
        const nullOrEmpty = val === undefined || val === "";

        return {
            "input-error": nullOrEmpty ? false : !isValidLatLng(val)
        };
    };

    const getButtonClass = () => {
        return {
            "btn-disabled": !isOverrideValid()
        };
    };

    const cancel = (evt: Event) => {
        evt.preventDefault();

        setOverride({ lat: undefined, lng: undefined });
    };

    const save = (evt: Event) => {
        evt.preventDefault();

        props.onSave({
            latitude: parseFloat(override().lat ?? ""),
            longitude: parseFloat(override().lng ?? "")
        });
    };

    const clearOverride = (evt: Event) => {
        evt.preventDefault();

        props.onClearOverride();
    };

    return (
        <div class="mx-4">
            <SelectionScope count={props.selectedCount} />

            <div>
                <input
                    type="text"
                    class={["input input-sm w-300px", getValidationClass(override().lat)]}
                    placeholder="Latitude"
                    aria-label="Latitude"
                    onPaste={onPaste}
                    value={override().lat ?? ""}
                    onInput={evt =>
                        setOverride(prev => ({ lat: evt.currentTarget.value, lng: prev.lng }))
                    }
                />
            </div>

            <div class="mt-2">
                <input
                    type="text"
                    class={["input input-sm w-300px", getValidationClass(override().lng)]}
                    placeholder="Longitude"
                    aria-label="Longitude"
                    onPaste={onPaste}
                    value={override().lng ?? ""}
                    onInput={evt =>
                        setOverride(prev => ({ lat: prev.lat, lng: evt.currentTarget.value }))
                    }
                />
            </div>

            <div class="mt-4">
                <button
                    class={["btn btn-sm btn-primary btn-outline mr-2", getButtonClass()]}
                    disabled={!isOverrideValid()}
                    onClick={save}
                >
                    Save
                </button>
                <button class="btn btn-sm btn-error btn-outline" onClick={cancel}>
                    Cancel
                </button>
            </div>

            <div class="mt-4">
                <button
                    class={[
                        "btn btn-sm btn-error btn-outline",
                        { "btn-disabled": props.selectedCount === 0 }
                    ]}
                    disabled={props.selectedCount === 0}
                    onClick={clearOverride}
                >
                    Clear Override
                </button>
            </div>

            <Show when={props.message}>
                <p class="text-sm text-error mt-2" role="alert">
                    {props.message}
                </p>
            </Show>
        </div>
    );
};

export default BulkEditGpsCard;
