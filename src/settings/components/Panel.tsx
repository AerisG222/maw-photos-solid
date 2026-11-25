import { ParentComponent } from "solid-js";

interface Props {
    title: string;
}

const Panel: ParentComponent<Props> = props => {
    return (
        <div class="border-1 bg-base-200 border-secondary/20 rounded-sm py-2 px-4 min-w-[300px] max-w-[500px]">
            <h2 class="head2">{props.title}</h2>
            {props.children}
        </div>
    );
};

export default Panel;
