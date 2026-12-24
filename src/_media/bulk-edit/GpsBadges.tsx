import { Component, Show, createSignal, onCleanup } from "solid-js";

import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { GpsDetail } from "../../_models/GpsDetail";
import { copyGps } from "../../_models/utils/GpsUtils";
import { FarMeters, formatMeters, movedMeters, recordedLocation } from "./_movedGps";

import Icon from "../../_components/icon/Icon";
import IconButton from "../../_components/icon/IconButton";

/*
   A pin saying a photo has this location, which copies it when pressed - to be
   pasted as the override of others. How that went shows in place of the pin
   for a moment.
*/
const CopyPin: Component<{ gps: GpsCoordinate; label: string; icon: string }> = props => {
    const [copied, setCopied] = createSignal<boolean>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => clearTimeout(timer));

    const copy = async () => {
        const result = await copyGps(props.gps);

        setCopied(result);
        clearTimeout(timer);
        timer = setTimeout(() => setCopied(undefined), 1500);
    };

    const label = () => {
        if (copied() === undefined) {
            return props.label;
        }

        return copied() ? "Copied" : "Copy Failed";
    };

    const icon = () => {
        if (copied() === undefined) {
            return props.icon;
        }

        return copied()
            ? "icon-[ic--round-check] text-success"
            : "icon-[ic--round-error-outline] text-error";
    };

    return (
        <IconButton label={label()} buttonClasses="btn-xs btn-ghost" onClick={() => void copy()}>
            <Icon classes={`${icon()} text-base`} />
        </IconButton>
    );
};

/*
   Where a photo's location comes from: its file, an override, or both - and
   with both, how far apart they are. An override on a photo that already knew
   where it was is the one worth a second look, more so the further it moved.
*/
const GpsBadges: Component<{ gps: GpsDetail | undefined }> = props => {
    const moved = () => movedMeters(props.gps);

    return (
        <>
            <Show when={recordedLocation(props.gps)}>
                {gps => (
                    <CopyPin
                        gps={gps()}
                        label="Copy Original Location"
                        icon="icon-[ic--round-place] text-success"
                    />
                )}
            </Show>
            <Show when={props.gps?.override}>
                {gps => (
                    <CopyPin
                        gps={gps()}
                        label="Copy GPS Override"
                        icon="icon-[ic--round-edit-location-alt] text-info"
                    />
                )}
            </Show>
            {/* not on the value itself: 0 is an answer */}
            <Show when={moved() !== undefined}>
                <span
                    class={[
                        "text-xs tabular-nums",
                        moved()! > FarMeters ? "font-bold text-warning" : "text-muted"
                    ]}
                    title={`The override is ${formatMeters(moved()!)} from the original location`}
                >
                    {formatMeters(moved()!)}
                </span>
            </Show>
        </>
    );
};

export default GpsBadges;
