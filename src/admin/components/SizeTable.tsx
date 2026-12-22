import { Component, For } from "solid-js";

import { formatCount, formatStorage } from "../../stats/_funcs";

interface Props {
    label: string;
    nameHeading: string;
    countHeading: string;
    // largest first, as the API sends them
    rows: { name: string; count: number | null; bytes: number }[];
}

// what takes up the space
const SizeTable: Component<Props> = props => (
    <div class="overflow-x-auto">
        <table class="table table-xs" aria-label={props.label}>
            <thead>
                <tr>
                    <th scope="col">{props.nameHeading}</th>
                    <th scope="col" class="text-right">
                        {props.countHeading}
                    </th>
                    <th scope="col" class="text-right">
                        Size
                    </th>
                </tr>
            </thead>
            <tbody>
                <For each={props.rows} keyed={r => r.name}>
                    {row => (
                        <tr>
                            <th scope="row" class="font-normal">
                                {row().name}
                            </th>
                            <td class="text-right tabular-nums">
                                {row().count === null ? "-" : formatCount(row().count!)}
                            </td>
                            <td class="text-right tabular-nums">{formatStorage(row().bytes)}</td>
                        </tr>
                    )}
                </For>
            </tbody>
        </table>
    </div>
);

export default SizeTable;
