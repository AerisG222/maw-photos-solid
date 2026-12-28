import { expect, test } from "vitest";

import { id } from "../_testing/access";
import { statusOf, submission } from "../_testing/sharing";
import { batchSubmissions, isWaitingFor, mapSubmission } from "./Submission";

const added = (name: string, category: string, by: string) => {
    const dto = submission(name, { submittedBy: id(by) });

    return mapSubmission({ ...dto, media: { ...dto.media, categoryId: id(category) } });
};

test("photos are decided about by category and by who added them", () => {
    const batches = batchSubmissions([
        added("1", "hike", "max"),
        added("2", "party", "max"),
        added("3", "hike", "gran"),
        added("4", "hike", "max")
    ]);

    // a category's are together, whoever added to it
    expect(batches.map(b => b.submissions.map(s => s.media.slug))).toEqual([
        ["1", "4"],
        ["3"],
        ["2"]
    ]);
});

test("an admin is waited for only where nobody else owns the category", () => {
    const admin = statusOf("mike", [], true);
    const waiting = (over: object) => mapSubmission(submission("1", over));

    expect(isWaitingFor(waiting({}), statusOf("anna"))).toBe(true);
    expect(isWaitingFor(waiting({}), admin)).toBe(false);
    expect(isWaitingFor(waiting({ categoryOwnerId: null }), admin)).toBe(true);
    expect(isWaitingFor(waiting({ declinedAt: "2027-07-06" }), statusOf("anna"))).toBe(false);
    expect(isWaitingFor(waiting({ canDecide: false }), statusOf("anna"))).toBe(false);
});
