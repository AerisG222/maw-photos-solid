import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, createStore, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { MediaContext } from "../../_contexts/api/MediaContext";
import AccessCard from "./AccessCard";

/*
   The restriction stood in for the way solid-query 6 answers: one store for
   its data, each new answer reconciled into it. So stepping between two
   unrestricted photos changes nothing the card can see in the answer.
*/
const [answer] = createRoot(() => createStore({ roles: [] as string[] }));

const mutation = () => ({ isPending: false, error: null, reset: vi.fn(), mutate: vi.fn() });

const mediaService = {
    rolesQuery: () => ({
        isSuccess: true,
        isError: false,
        data: ["admin", "friend", "family"]
    }),
    mediaRolesQuery: () => ({
        isSuccess: true,
        isError: false,
        get data() {
            return answer.roles;
        }
    }),
    setMediaRolesMutation: mutation(),
    clearMediaRolesMutation: mutation()
} as never;

afterEach(cleanup);

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const ticked = (role: string) =>
    screen.getByRole<HTMLInputElement>("checkbox", { name: role }).checked;

describe("who may see the photo", () => {
    test("starts again on another photo, even where neither is restricted", () => {
        const [active, setActive] = createSignal(media("a"));

        render(() => (
            <MediaContext value={mediaService}>
                <AccessCard activeMedia={active()} />
            </MediaContext>
        ));
        flush();

        expect(ticked("admin")).toBe(true);
        expect(ticked("friend")).toBe(false);

        fireEvent.click(screen.getByRole("checkbox", { name: "friend" }));
        expect(ticked("friend")).toBe(true);

        setActive(media("b"));
        flush();

        expect(ticked("admin")).toBe(true);
        expect(ticked("friend")).toBe(false);
    });
});
