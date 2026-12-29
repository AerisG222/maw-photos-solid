import { Component } from "solid-js";

import { useShareLinks } from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { Uuid } from "../../_models/Uuid";

import Section from "../../_components/layout/Section";
import LinkForm from "../../sharing/components/LinkForm";
import LinkList from "../../sharing/components/LinkList";

// links anyone can open to look at one category
const CategoryLinks: Component<{ categoryId: Uuid }> = props => {
    const links = suspending(useShareLinks(() => props.categoryId));

    return (
        <Section title="View only links">
            <p class="my-2 text-sm text-muted">
                For somebody with no account. Anybody who has the link can look, and can pass it on.
                They see the photos and videos, and the name and date. They do not see photos you
                restricted, comments, or the names of people and places.
            </p>
            <LinkForm categoryId={props.categoryId} />
            <LinkList links={links.data} />
        </Section>
    );
};

export default CategoryLinks;
