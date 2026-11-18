import { createWindowSize } from "@solid-primitives/resize-observer";
import { createContext, ParentComponent, useContext } from "solid-js";

export interface WindowSizeState {
    readonly width: number;
    readonly height: number;
}

export type WindowSizeContextValue = [state: WindowSizeState, actions: Record<string, never>];

const WindowSizeContext = createContext<WindowSizeContextValue>();

/*
   The primitive's own object, handed on as it is: its width and height are
   already reactive. This used to copy them into a store from an effect, which
   is a second copy of the same two numbers - and since effects run after the
   first render, everything drawn in that render saw the placeholder 1000x1000
   rather than the window. Solid 2 also forbids writing from a computation, so
   the copy would have had to move anyway.
*/
export const WindowSizeProvider: ParentComponent = props => {
    const size = createWindowSize();

    return (
        <WindowSizeContext.Provider value={[size, {}]}>{props.children}</WindowSizeContext.Provider>
    );
};

export const useWindowSizeContext = () => {
    const ctx = useContext(WindowSizeContext);

    if (ctx) {
        return ctx;
    }

    throw new Error("Window Size context not provided by ancestor component!");
};
