import {
    createContext,
    createMemo,
    ParentComponent,
    useContext,
    createStore,
    createEffect
} from "solid-js";
import type { JSX } from "@solidjs/web";

export interface VisualEffectsState {
    // filters
    readonly grayscale: number;
    readonly sepia: number;
    readonly brightness: number;
    readonly saturation: number;
    readonly contrast: number;
    readonly invert: number;
    readonly blur: number;
    readonly hueRotate: number;

    // transforms
    readonly rotation: number;
    readonly flipHorizontal: boolean;
    readonly flipVertical: boolean;
}

export const defaultVisualEffects: VisualEffectsState = {
    // filters
    grayscale: 0,
    sepia: 0,
    brightness: 100,
    saturation: 100,
    contrast: 100,
    invert: 0,
    blur: 0,
    hueRotate: 0,

    // transforms
    rotation: 0,
    flipHorizontal: false,
    flipVertical: false
};

export type VisualEffectsContextValue = [
    state: VisualEffectsState,
    actions: {
        reset: () => void;

        setGrayscale: (value: number) => void;
        setBrightness: (value: number) => void;
        setContrast: (value: number) => void;
        setBlur: (value: number) => void;
        setSepia: (value: number) => void;
        setSaturation: (value: number) => void;
        setInvert: (value: number) => void;
        setHueRotate: (value: number) => void;
        getFilterStyles: () => JSX.CSSProperties;

        rotateClockwise: () => void;
        rotateCounterClockwise: () => void;
        flipHorizontal: () => void;
        flipVertical: () => void;
        getTransformStyles: () => JSX.CSSProperties;
    }
];

const VisualEffectsContext = createContext<VisualEffectsContextValue>();

export const VisualEffectsProvider: ParentComponent = props => {
    const [state, setState] = createStore({ ...defaultVisualEffects });

    const reset = () =>
        setState(s => {
            Object.assign(s, defaultVisualEffects);
        });

    const setGrayscale = (value: number) =>
        setState(s => {
            s.grayscale = value;
        });
    const setBrightness = (value: number) =>
        setState(s => {
            s.brightness = value;
        });
    const setContrast = (value: number) =>
        setState(s => {
            s.contrast = value;
        });
    const setBlur = (value: number) =>
        setState(s => {
            s.blur = value;
        });
    const setSepia = (value: number) =>
        setState(s => {
            s.sepia = value;
        });
    const setSaturation = (value: number) =>
        setState(s => {
            s.saturation = value;
        });
    const setInvert = (value: number) =>
        setState(s => {
            s.invert = value;
        });
    const setHueRotate = (value: number) =>
        setState(s => {
            s.hueRotate = value;
        });

    const getFilterStyles = (): JSX.CSSProperties => {
        const style: string[] = [];

        if (state.grayscale > 0) {
            style.push(`grayscale(${state.grayscale}%)`);
        }

        if (state.sepia > 0) {
            style.push(`sepia(${state.sepia}%)`);
        }

        if (state.blur > 0) {
            style.push(`blur(${state.blur}px)`);
        }

        if (state.saturation !== 100) {
            style.push(`saturate(${state.saturation}%)`);
        }

        if (state.brightness !== 100) {
            style.push(`brightness(${state.brightness}%)`);
        }

        if (state.contrast !== 100) {
            style.push(`contrast(${state.contrast}%)`);
        }

        if (state.hueRotate > 0) {
            style.push(`hue-rotate(${state.hueRotate}deg)`);
        }

        if (state.invert > 0) {
            style.push(`invert(${state.invert}%)`);
        }

        if (style.length > 0) {
            return { filter: style.join(" ") };
        }

        return {};
    };

    const rotateClockwise = () =>
        setState(s => {
            s.rotation += 90;
        });
    const rotateCounterClockwise = () =>
        setState(s => {
            s.rotation -= 90;
        });
    const flipHorizontal = () =>
        setState(s => {
            s.flipHorizontal = !s.flipHorizontal;
        });
    const flipVertical = () =>
        setState(s => {
            s.flipVertical = !s.flipVertical;
        });

    const getTransformStyles = (): JSX.CSSProperties => {
        const style: string[] = [];

        if (state.rotation !== 0) {
            style.push(`rotate(${state.rotation}deg)`);
        }

        if (state.flipHorizontal) {
            style.push("scaleX(-1)");
        }

        if (state.flipVertical) {
            style.push("scaleY(-1)");
        }

        if (style.length > 0) {
            return { transform: style.join(" ") };
        }

        return {};
    };

    return (
        <VisualEffectsContext
            value={[
                state,
                {
                    reset,
                    setGrayscale,
                    setBrightness,
                    setContrast,
                    setBlur,
                    setSepia,
                    setSaturation,
                    setInvert,
                    setHueRotate,
                    getFilterStyles,
                    rotateClockwise,
                    rotateCounterClockwise,
                    flipHorizontal,
                    flipVertical,
                    getTransformStyles
                }
            ]}
        >
            {props.children}
        </VisualEffectsContext>
    );
};

export const useVisualEffectsContext = () => {
    const ctx = useContext(VisualEffectsContext);

    if (ctx) {
        return ctx;
    }

    throw new Error("VisualEffects context not provided by ancestor component!");
};

/*
   Clear the adjustments when the photograph changes.

   They used to persist for as long as you stayed within a media root, which
   sounds like a convenience and is mostly a trap. A rotation is the clearest
   case: you turn a sideways photograph the right way up, step to the next one,
   and now *that* one is lying on its side for no reason you can see. The
   filters are the same fault at lower volume - a sepia left on quietly recolors
   everything you look at afterwards, and the control that would undo it is
   inside a card you may not have open.

   Deferred, so arriving at the first photograph is not treated as a change.
   `reset` stays where it is: this is about the adjustments not outliving their
   subject, not about removing the way to clear them deliberately.
*/
export const useResetEffectsOnMediaChange = (subject: () => unknown) => {
    const [, { reset }] = useVisualEffectsContext();

    /*
       A memo, so this follows the subject's value. An effect alone runs
       whenever the accessor's own reads change - and callers pass the media's id read
       off the media object, which favoriting replaces with a patched copy of
       the same photo, undoing a rotation nobody asked to undo.
    */
    const current = createMemo(subject);

    createEffect(current, () => reset(), { defer: true });
};
