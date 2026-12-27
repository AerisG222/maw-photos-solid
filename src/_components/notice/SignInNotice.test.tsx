import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { OwnSignIn } from "../../_models/Access";
import { ApiProvider, answering } from "../../_testing/api";
import { ownSignIn } from "../../_testing/signIns";
import SignInNotice from "./SignInNotice";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const mount = (signIns: OwnSignIn[]) => {
    let left = signIns;

    const asked = answering((path, init) => {
        if (init?.method === "POST") {
            const { externalId } = JSON.parse(init.body as string) as { externalId: string };

            left = path.endsWith("confirm")
                ? left.map(s => (s.externalId === externalId ? { ...s, isConfirmed: true } : s))
                : left.filter(s => s.externalId !== externalId);

            return new Response(null, { status: 204 });
        }

        return left;
    });

    render(() => (
        <ApiProvider>
            <SignInNotice />
        </ApiProvider>
    ));

    return asked;
};

const mine = ownSignIn("anna", { isCurrent: true });
const added = ownSignIn("other", { isConfirmed: false });

test.each([
    ["Yes, it is mine", "confirm"],
    ["No, remove it", "remove"]
])("asks about one that was added: %s", async (name, path) => {
    const asked = mount([mine, added]);

    expect(await screen.findByRole("dialog", { name: "Was this you?" })).toHaveTextContent(
        "other@example.test (Google)"
    );
    fireEvent.click(screen.getByRole("button", { name }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(asked).toContain(`POST auth/sign-ins/${path}`);
});

// or whoever added it could answer for themselves
test("never asks the one that was added", async () => {
    const asked = mount([ownSignIn("anna"), { ...added, isCurrent: true }]);

    await waitFor(() => expect(asked).toEqual(["GET auth/sign-ins"]));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
