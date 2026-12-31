import { Accessor, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { useCategorySubmissions } from "../../_contexts/api/sharing";
import { useUploads } from "../../_contexts/api/uploads";
import { canUpload } from "../../_models/AccountStatus";
import { Uuid } from "../../_models/Uuid";
import { queued } from "../../_uploads/_queue";

// what the reader sent to a category that is not in it yet, and whether they may send more
export const useCategoryUploads = (categoryId: Accessor<Uuid>) => {
    const [auth] = useContext(AuthContext);
    const submissions = useCategorySubmissions(categoryId);
    const mayUpload = () => canUpload(auth.accountStatus) && !!submissions.data?.canAdd;
    const overview = useUploads(mayUpload);

    // leaving out those being sent right now, which are in the panel on every page
    const uploads = () => {
        const sending = new Set(
            queued()
                .filter(f => f.state !== "done")
                .map(f => f.uploadId)
        );

        return (
            overview.data?.uploads.filter(
                u => u.categoryId === categoryId() && !sending.has(u.id)
            ) ?? []
        );
    };

    return { mayUpload, uploads };
};
