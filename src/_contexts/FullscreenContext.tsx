import { createContext, ParentComponent, useContext, createStore } from "solid-js";
import { Writable } from "./_writable";

export interface FullscreenState {
    readonly isFullscreen: boolean;
}

export const defaultFullscreenState: FullscreenState = {
    isFullscreen: false
};

export type FullscreenContextValue = [
    state: FullscreenState,
    actions: {
        setFullscreen: (isFullscreen: boolean) => void;
    }
];

const FullscreenContext = createContext<FullscreenContextValue>();

export const FullscreenProvider: ParentComponent = props => {
    const [state, setState] = createStore<Writable<FullscreenState>>(
        structuredClone(defaultFullscreenState)
    );
    const setFullscreen = (isFullscreen: boolean) =>
        setState(s => {
            s.isFullscreen = isFullscreen;
        });

    return (
        <FullscreenContext value={[state, { setFullscreen }]}>{props.children}</FullscreenContext>
    );
};

export const useFullscreenContext = () => {
    const ctx = useContext(FullscreenContext);

    if (ctx) {
        return ctx;
    }

    throw new Error("Fullscreen context not provided by ancestor component!");
};
