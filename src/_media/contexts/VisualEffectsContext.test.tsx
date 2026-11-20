import { cleanup, render } from "@solidjs/testing-library";
import { createSignal, flush, useContext } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import {
    VisualEffectsProvider,
    useResetEffectsOnMediaChange,
    VisualEffectsContext,
    type VisualEffectsContextValue
} from "./VisualEffectsContext";

/*
   Adjustments belong to the photograph they were applied to.

   They used to persist for as long as you stayed within a media root. A
   rotation is the clearest case against it: you turn a sideways photograph the
   right way up, step to the next one, and that one is now lying on its side for
   no reason you can see. A sepia is the same fault more quietly - it recolors
   everything you look at afterwards, and the control that undoes it is inside a
   card you may not have open.
*/
const mount = () => {
    const [subject, setSubject] = createSignal("photo-1");

    let api!: VisualEffectsContextValue;

    const Probe = () => {
        api = useContext(VisualEffectsContext);
        useResetEffectsOnMediaChange(subject);

        return <></>;
    };

    render(() => (
        <VisualEffectsProvider>
            <Probe />
        </VisualEffectsProvider>
    ));

    return { state: () => api[0], actions: () => api[1], setSubject };
};

afterEach(cleanup);

describe("visual effects", () => {
    test("a rotation does not follow you to the next photograph", () => {
        const { state, actions, setSubject } = mount();

        actions().rotateClockwise();
        flush();
        expect(state().rotation).toBe(90);

        setSubject("photo-2");

        flush();
        expect(state().rotation).toBe(0);
    });

    test("nor does a filter", () => {
        const { state, actions, setSubject } = mount();

        actions().setSepia(80);
        actions().setGrayscale(50);

        setSubject("photo-2");

        flush();
        expect(state().sepia).toBe(0);
        expect(state().grayscale).toBe(0);
    });

    // arriving at the first photograph is not a change of subject
    test("they survive the first render", () => {
        const { state, actions } = mount();

        actions().setSepia(80);

        flush();
        expect(state().sepia).toBe(80);
    });

    test("and staying on one photograph leaves them alone", () => {
        const { state, actions, setSubject } = mount();

        actions().flipHorizontal();
        setSubject("photo-1");

        flush();
        expect(state().flipHorizontal).toBe(true);
    });

    /*
       The subject the way MainItem passes it: the id, read off a media object.
       Favoriting replaces that object with a patched copy of the same photo,
       and a reset that followed the object rather than the id undid the
       rotation the moment the heart was clicked.
    */
    test("and favoriting the photograph is not a change of subject", () => {
        const [media, setMedia] = createSignal({ id: "photo-1", isFavorite: false });

        let api!: VisualEffectsContextValue;

        const Probe = () => {
            api = useContext(VisualEffectsContext);
            useResetEffectsOnMediaChange(() => media().id);

            return <></>;
        };

        render(() => (
            <VisualEffectsProvider>
                <Probe />
            </VisualEffectsProvider>
        ));

        api[1].rotateClockwise();
        setMedia({ id: "photo-1", isFavorite: true });

        flush();
        expect(api[0].rotation).toBe(90);

        setMedia({ id: "photo-2", isFavorite: true });

        flush();
        expect(api[0].rotation).toBe(0);
    });
});
