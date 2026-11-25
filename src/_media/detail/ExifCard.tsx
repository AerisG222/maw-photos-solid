import { Component, createSignal, For } from "solid-js";

import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { useMetadata } from "../../_contexts/api/media";
import { suspending } from "../../_contexts/api/_queryHooks";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
}

// TODO: consider adding reverse geocode info
const ExifCard: Component<Props> = props => {
    const [currentTab, setCurrentTab] = createSignal("");
    const mediaId = () => props.activeMedia!.id;
    // read under the boundary below: the first answer waits there, a failure throws to it
    const metadata = suspending(useMetadata(mediaId));

    const tabs = () => Object.keys(metadata.data);

    /*
       Derived rather than seeded by writing state while rendering, which is what
       the <For> below used to do on its first item. That write happened during
       render, and left the card pointing at a tab that no longer exists when the
       photo changed to one with different metadata groups.
    */
    const activeTab = () => {
        const chosen = currentTab();

        return chosen && tabs().includes(chosen) ? chosen : (tabs()[0] ?? "");
    };

    return (
        <QueryBoundary
            errorTitle="Could not load this photo's details"
            skeleton={<Loading />}
            on={mediaId()}
        >
            <div class="tabs tabs-border">
                <For each={tabs()}>
                    {key => (
                        <a
                            class={["tab", { "tab-active": activeTab() === key }]}
                            onClick={() => setCurrentTab(key)}
                        >
                            {key}
                        </a>
                    )}
                </For>

                <span class="grow tab-border" />
            </div>

            <table class="table table-xs table-zebra w-full">
                <tbody>
                    <For each={Object.entries(metadata.data[activeTab()] ?? {})}>
                        {entry => (
                            <tr>
                                <td>{entry[1].desc}</td>
                                <td>{entry[1].val}</td>
                            </tr>
                        )}
                    </For>
                </tbody>
            </table>
        </QueryBoundary>
    );
};

export default ExifCard;
