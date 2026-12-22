import { ParentComponent } from "solid-js";

const Section: ParentComponent<{ title: string }> = props => (
    <section
        aria-label={props.title}
        class="min-w-0 rounded-sm border-1 border-secondary/20 bg-base-200 px-4 py-2"
    >
        <h2 class="head2">{props.title}</h2>
        {props.children}
    </section>
);

export default Section;
