import { cleanup, render, screen } from "@solidjs/testing-library";
import { onCleanup } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import { WithRouter } from "../../_router/testing";
import Tile from "./Tile";

afterEach(cleanup);

/*
   A badge is handed over as JSX inside an object, which arrives as a getter:
   each read of it evaluates the caller's object again, making every badge in
   it again. Read twice per corner, a tile once made six hearts and showed one;
   the rest were never disposed and answered to all they read.
*/
describe("a tile's badges and label", () => {
    test("are each made once, and the one made is the one shown", async () => {
        let made = 0;
        let cleaned = 0;

        const Badge = () => {
            made++;
            onCleanup(() => cleaned++);

            return <span>badge</span>;
        };

        render(() => (
            <WithRouter>
                <Tile
                    link={{ to: "/" }}
                    src={undefined}
                    eager={false}
                    badges={{ topRight: <Badge />, bottomLeft: <span>count</span> }}
                    label={<Badge />}
                />
            </WithRouter>
        ));

        expect(await screen.findAllByText("badge")).toHaveLength(2);
        // the corner's and the label's
        expect(made).toBe(2);
        expect(cleaned).toBe(0);
    });
});
