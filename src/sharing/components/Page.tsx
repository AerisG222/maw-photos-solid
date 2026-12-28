import { ParentComponent } from "solid-js";

import Layout from "../../_components/layout/Layout";
import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import Toolbar from "./Toolbar";

interface Props {
    title: string;
    errorTitle: string;
}

const Page: ParentComponent<Props> = props => (
    <Layout toolbar={<Toolbar />} title={props.title}>
        <QueryBoundary errorTitle={props.errorTitle} skeleton={<Loading />}>
            <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-4 px-4">{props.children}</div>
        </QueryBoundary>
    </Layout>
);

export default Page;
