import { cleanup, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import Highcharts from "highcharts/esm/highcharts.js";
import { afterEach, describe, expect, test } from "vitest";

import Treemap from "./Treemap";

afterEach(cleanup);

const points = () =>
    Highcharts.charts
        .filter(chart => chart !== undefined)
        .at(-1)!
        .series[0]!.points.map(point => `${point.name}=${point.value}`)
        .join(" ");

describe("the treemap", () => {
    // and does so quietly: the suite fails on any diagnostic, see _testing/diagnostics.ts
    test("draws its data, and redraws in place when the data changes", () => {
        const [data, setData] = createSignal([
            { name: "2020", value: 7 },
            { name: "2021", value: 10 }
        ]);

        render(() => <Treemap data={data()} seriesName="Summary" formatFunc={String} />);
        flush();

        expect(points()).toBe("2020=7 2021=10");

        setData([
            { name: "2020", value: 5 },
            { name: "2021", value: 1 }
        ]);
        flush();

        expect(points()).toBe("2020=5 2021=1");
    });
});
