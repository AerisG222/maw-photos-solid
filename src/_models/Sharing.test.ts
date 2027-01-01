import { expect, test } from "vitest";

import { audience, invitation, sharingGroup } from "../_testing/sharing";
import { id } from "../_testing/access";
import { describeInvitation, describeShare, isMine, listNames } from "./Sharing";
import { statusOf } from "../_testing/sharing";

test("sharing names those who see it already, but not the admins", () => {
    const sharing = audience({
        groups: [
            sharingGroup("friends", { isShared: true }),
            sharingGroup("family"),
            sharingGroup("admin", { isShared: true, isAdmin: true })
        ],
        people: [{ id: id("gran"), name: "Gran" }]
    });

    expect(describeShare("club", { mediaCount: 1 }, sharing)).toBe(
        "club will see its 1 media item, and any you add later. It is already shared with friends and Gran. They will all see each other's comments, and the names on them."
    );
    expect(describeShare("club", { mediaCount: 0 }, audience())).toBe(
        "club will see the media you add."
    );
});

test("nothing is somebody's before it is known who they are", () => {
    expect(isMine({ ownerId: id("anna") }, statusOf("anna"))).toBe(true);
    expect(isMine({ ownerId: null }, { ...statusOf("anna"), id: null })).toBe(false);
    expect(isMine({ ownerId: null }, undefined)).toBe(false);
});

test("names are listed as a sentence", () => {
    expect([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(listNames)).toEqual([
        "",
        "a",
        "a and b",
        "a, b and c"
    ]);
});

test("each invitation says what became of it", () => {
    const day = (date: string) => date.slice(0, 10);

    expect(describeInvitation(invitation("a"), day)).toBe("Waiting, until 2027-07-08");
    expect(describeInvitation(invitation("a", { state: "expired" }), day)).toBe(
        "Not used in time, by 2027-07-08"
    );
    expect(
        describeInvitation(
            invitation("a", {
                state: "accepted",
                acceptedAt: "2027-07-02T12:00:00Z",
                acceptedByName: "Max"
            }),
            day
        )
    ).toBe("Accepted by Max, 2027-07-02");
});
