import { Component, createEffect, onCleanup, untrack } from "solid-js";
// Highcharts stays on purpose. @tanstack/charts (~80K gzip smaller) was tried on 2026-09-26 and
// reverted for how it looked: its treemap labels are centered, single-line and hidden when they
// don't fit, where this one draws them top-left on two lines. Re-checked at 1.1 (2026-10-09) and
// 1.5 (2026-11-20): no label placement or multi-line options, and the Solid adapter still peers
// solid-js 1. Worth revisiting only if those options land, or if drawing labels ourselves is OK.
//
// Import the ESM build explicitly, core and modules alike. highcharts 13.0.1 added a
// "module" field, so the bare "highcharts" specifier now resolves to esm/highcharts.js in a
// bundle while "highcharts/modules/*" stay UMD - and those UMD modules compose against a
// `window._Highcharts` global the ESM core never sets, so they blow up on undefined. The
// esm/modules/* variants import the core directly, keeping everything on one instance.
import Highcharts from "highcharts/esm/highcharts.js";
import "highcharts/esm/modules/heatmap.js";
import "highcharts/esm/modules/treemap.js";

interface Props {
    data: { name: string; value: number | undefined }[];
    seriesName: string;
    formatFunc: (value: number) => string;
    onSelectPoint?: (point: Highcharts.Point, event: Highcharts.PointClickEventObject) => void;
}

const Treemap: Component<Props> = props => {
    let el: HTMLDivElement | undefined;
    let chart: Highcharts.Chart | undefined;

    const labelFormat = (x: Highcharts.Point) =>
        `<b>${x.name}</b><br/>${props.formatFunc(x.value!)}`;

    const createChart = (data: Props["data"]) =>
        Highcharts.chart(el!, {
            accessibility: {
                enabled: false
            },
            title: undefined,
            // https://www.learnui.design/tools/data-color-picker.html
            // https://medialab.github.io/iwanthue/
            colors: [
                "#ab5e85",
                "#51c3e0",
                "#7b285c",
                "#9ec4e8",
                "#483a8b",
                "#d9c6dd",
                "#8d4692",
                "#6d94a9",
                "#da72ad",
                "#2d5d70",
                "#e0a3de",
                "#41465b",
                "#a988da",
                "#6d4858",
                "#6193d1",
                "#59486f",
                "#636ec2",
                "#676a84",
                "#3f4e85",
                "#a58cae"
            ],
            chart: {
                height: el?.parentElement?.clientHeight,
                margin: 0,
                reflow: true,
                style: {
                    fontFamily:
                        "Nunito Sans,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica Neue,Arial,Noto Sans,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol,Noto Color Emoji"
                }
            },
            plotOptions: {
                series: {
                    cursor: props.onSelectPoint ? "pointer" : undefined
                },
                treemap: {
                    tooltip: {
                        pointFormatter: function () {
                            return `<b>${this.name}</b>: ${props.formatFunc(this.value!)}`;
                        }
                    }
                }
            },
            series: [
                {
                    name: props.seriesName,
                    type: "treemap",
                    layoutAlgorithm: "squarified",
                    colorByPoint: true,
                    point: {
                        events: {
                            click: function (evt: Highcharts.PointClickEventObject) {
                                if (props.onSelectPoint) {
                                    props.onSelectPoint(this, evt);
                                }
                            },
                            mouseOver: function () {
                                const newColor = Highcharts.color(this.color ?? "#000000")
                                    .brighten(0.2)
                                    .get();
                                this.update({ color: newColor }, true);
                            },
                            mouseOut: function () {
                                const newColor = Highcharts.color(this.color ?? "#000000")
                                    .brighten(-0.2)
                                    .get();
                                this.update({ color: newColor }, false);
                            }
                        }
                    },
                    dataLabels: {
                        enabled: true,
                        style: {
                            fontSize: "12px",
                            fontWeight: "normal",
                            textOutline: "none"
                        }
                    },
                    levels: [
                        {
                            level: 1,
                            borderWidth: 1,
                            borderColor: "#ffffff22",
                            dataLabels: {
                                enabled: true,
                                align: "left",
                                verticalAlign: "top",
                                formatter: function () {
                                    return labelFormat(this);
                                }
                            }
                        }
                    ],
                    data
                }
            ]
        });

    // build the chart once, then update the series data in place on changes
    // rather than recreating (and leaking) a whole chart each time
    createEffect(
        () => props.data,
        data => {
            if (chart) {
                chart.series[0]?.setData(data, true);
            } else {
                // the name, the height and the click handler are the chart's from the start; read once, as it is made
                chart = untrack(() => createChart(data));
            }
        }
    );

    /*
       Fills the row the page gives it, which is only known once it is laid out.
       Read once as the chart was made, the parent had no height yet, so the chart
       kept the library's default of 400px with the screen's worth of room below.
       The row's height comes from the page's grid rather than from this, so
       setting it cannot change what is being watched.
    */
    createEffect(
        () => el?.parentElement,
        parent => {
            // absent in jsdom, where nothing is laid out to fill anyway
            if (!parent || typeof ResizeObserver === "undefined") {
                return;
            }

            const observer = new ResizeObserver(() => {
                const height = parent.clientHeight;

                if (chart && height > 0 && height !== chart.chartHeight) {
                    chart.setSize(undefined, height, false);
                }
            });

            observer.observe(parent);

            return () => observer.disconnect();
        }
    );

    onCleanup(() => {
        chart?.destroy();
        chart = undefined;
    });

    return <div ref={el} />;
};

export default Treemap;
