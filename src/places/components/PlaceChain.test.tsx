import { cleanup, render, screen } from "@solidjs/testing-library";
import { linkOptions } from "@tanstack/solid-router";
import { afterEach, expect, test } from "vitest";

import { PlaceKindCity, PlaceKindCountry } from "../../_models/Place";
import { Uuid } from "../../_models/Uuid";
import { WithRouter } from "../../_router/testing";
import PlaceChain from "./PlaceChain";

afterEach(cleanup);

/*
   A button inside a link is not valid HTML, and a click on it followed the link
   too. The menu sits beside the last rung's link, in the same frame.
*/
test("the last place's menu is beside its link, not inside it", () => {
    render(() => (
        <WithRouter>
            <PlaceChain
                links={[
                    {
                        id: "fr" as Uuid,
                        name: "France",
                        kind: PlaceKindCountry,
                        coverUrl: null,
                        mediaCount: 9
                    },
                    {
                        id: "pa" as Uuid,
                        name: "Paris",
                        kind: PlaceKindCity,
                        coverUrl: null,
                        mediaCount: 4
                    }
                ]}
                link={() => linkOptions({ to: "/" })}
                actions={<button>Change Paris</button>}
            />
        </WithRouter>
    ));

    const menu = screen.getByRole("button", { name: "Change Paris" });

    expect(menu.closest("a")).toBeNull();
    expect(menu.parentElement).toContainElement(screen.getByTitle("Paris"));
    expect(menu.parentElement).not.toContainElement(screen.getByTitle("France"));
});
