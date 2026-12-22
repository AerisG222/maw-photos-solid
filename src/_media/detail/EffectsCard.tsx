import { Component, useContext } from "solid-js";

import { defaultVisualEffects } from "../contexts/VisualEffectsContext";
import { VisualEffectsContext } from "../contexts/VisualEffectsContext";

import AdjustControls from "./AdjustControls";
import EffectSlider from "./EffectSlider";

const EffectsCard: Component = () => {
    const [
        visualEffectsState,
        {
            reset,
            setGrayscale,
            setBrightness,
            setContrast,
            setBlur,
            setSepia,
            setSaturation,
            setInvert,
            setHueRotate
        }
    ] = useContext(VisualEffectsContext);

    return (
        <>
            <AdjustControls />

            <div class="flex gap-2">
                <div class="w-full">
                    <EffectSlider
                        name="Grayscale"
                        value={visualEffectsState.grayscale}
                        max={100}
                        defaultValue={defaultVisualEffects.grayscale}
                        onChange={setGrayscale}
                    />
                    <EffectSlider
                        name="Brightness"
                        value={visualEffectsState.brightness}
                        unit="%"
                        max={1000}
                        defaultValue={defaultVisualEffects.brightness}
                        onChange={setBrightness}
                    />
                    <EffectSlider
                        name="Contrast"
                        value={visualEffectsState.contrast}
                        unit="%"
                        max={1000}
                        defaultValue={defaultVisualEffects.contrast}
                        onChange={setContrast}
                    />
                    <EffectSlider
                        name="Blur"
                        value={visualEffectsState.blur}
                        unit="px"
                        max={10}
                        step={0.1}
                        defaultValue={defaultVisualEffects.blur}
                        onChange={setBlur}
                    />
                </div>

                <div />

                <div class="w-full">
                    <EffectSlider
                        name="Sepia"
                        value={visualEffectsState.sepia}
                        max={100}
                        defaultValue={defaultVisualEffects.sepia}
                        onChange={setSepia}
                    />
                    <EffectSlider
                        name="Saturation"
                        value={visualEffectsState.saturation}
                        unit="%"
                        max={1000}
                        defaultValue={defaultVisualEffects.saturation}
                        onChange={setSaturation}
                    />
                    <EffectSlider
                        name="Invert"
                        value={visualEffectsState.invert}
                        unit="%"
                        max={100}
                        defaultValue={defaultVisualEffects.invert}
                        onChange={setInvert}
                    />
                    <EffectSlider
                        name="Hue-Rotate"
                        value={visualEffectsState.hueRotate}
                        unit="°"
                        max={360}
                        defaultValue={defaultVisualEffects.hueRotate}
                        onChange={setHueRotate}
                    />
                </div>
            </div>

            <button id="effect-reset" class="mt-4 btn btn-sm btn-error btn-outline" onClick={reset}>
                Reset
            </button>
        </>
    );
};

export default EffectsCard;
