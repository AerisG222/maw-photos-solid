import { Component, Show, createSignal } from "solid-js";

import { useShareLinks } from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { byLastUsed } from "../../_models/ShareLink";

import Section from "../../_components/layout/Section";
import LinkList from "./LinkList";

// the links to every category the reader may share, so that none is forgotten
const AllLinks: Component = () => {
    const links = suspending(useShareLinks());
    const [isByUse, setIsByUse] = createSignal(false);

    const sorted = () => (isByUse() ? [...links.data].sort(byLastUsed) : links.data);

    return (
        <Section title="View only links">
            <p class="my-2 text-sm text-muted">
                Anybody with one of these can look at the category it is for, without signing in.
                Make one in the category itself, under Sharing.
            </p>
            <Show when={links.data.length > 0} fallback={<p>There are none.</p>}>
                <label class="flex items-center gap-2 text-sm">
                    Show first
                    <select
                        class="select select-sm w-auto"
                        value={isByUse() ? "use" : "new"}
                        onChange={evt => setIsByUse(evt.currentTarget.value === "use")}
                    >
                        <option value="new">the newest</option>
                        <option value="use">not opened for longest</option>
                    </select>
                </label>
                <LinkList links={sorted()} showCategory />
            </Show>
        </Section>
    );
};

export default AllLinks;
