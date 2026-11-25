import { ParentComponent } from "solid-js";

interface Props {
    icon: string;
    title: string;
}

const InfoCard: ParentComponent<Props> = props => {
    return (
        <div class="bg-base-300 rounded m-1 p-2 border-1 border-secondary/20 max-h-164 overflow-y-auto">
            <div class="flex items-center text-secondary">
                <span class={`block mr-2 icon-md ${props.icon}`} />
                <span class="block text-sm font-bold">{props.title}</span>
            </div>

            <div class="mt-2">{props.children}</div>
        </div>
    );
};

export default InfoCard;
