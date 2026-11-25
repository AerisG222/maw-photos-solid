import { ParentComponent } from "solid-js";

const Panel: ParentComponent = props => {
    return <div class="flex flex-wrap gap-4 mb-4 justify-center">{props.children}</div>;
};

export default Panel;
