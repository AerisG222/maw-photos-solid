import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { QueryClient } from "@tanstack/solid-query";
import { afterEach, expect, test, vi } from "vitest";

import { AuthContext } from "../../_contexts/AuthContext";
import { queryKeys } from "../../_contexts/api/_queryKeys";
import { Upload, UploadMatch, UploadOverview } from "../../_models/Upload";
import { id, refusal } from "../../_testing/access";
import { ApiProvider, answering, testQueryClient } from "../../_testing/api";
import { signedInAs } from "../../_testing/sharing";
import { clear, stop } from "../../_uploads/_queue";
import UploadPanel from "../../_uploads/UploadPanel";
import CategoryUploads from "./CategoryUploads";

afterEach(() => {
    stop();
    clear();
    cleanup();
    vi.unstubAllGlobals();
});

const upload = (name: string, over: Partial<Upload> = {}): Upload => ({
    id: id(name),
    categoryId: id("hike"),
    categoryName: "Hike",
    status: "received",
    reason: null,
    fileName: `${name}.jpg`,
    fileSize: 3,
    fileModified: null,
    receivedBytes: 3,
    created: "2027-07-05T12:00:00Z",
    processing: "waiting",
    ...over
});

interface Setup {
    admin?: boolean;
    uploads?: Upload[];
    // by the file's name
    answers?: Record<string, Partial<UploadMatch>>;
    // what becomes of what is sent
    outcome?: Upload["status"];
    // the end of what is refused
    refuse?: string;
    client?: QueryClient;
}

// the API, keeping what it is sent
const mount = ({
    admin = true,
    uploads = [],
    answers = {},
    outcome = "received",
    refuse,
    client
}: Setup = {}) => {
    let there = [...uploads];

    const asked = answering((path, init) => {
        const body = typeof init?.body === "string" ? (JSON.parse(init.body) as object) : {};

        if (refuse && path.endsWith(refuse)) {
            return refusal(409, "Only for some groups.");
        }

        if (path.endsWith("/submissions")) {
            return { canAdd: true, needsApproval: false, canDecide: true, submissions: [] };
        }

        if (path === "uploads/find") {
            return (body as { files: { name: string }[] }).files.map((f, fileIndex) => ({
                fileIndex,
                answer: "send",
                uploadId: null,
                categoryId: null,
                categoryName: null,
                mediaId: null,
                canMove: false,
                ...answers[f.name]
            }));
        }

        if (path === "uploads" && init?.method === "POST") {
            const { fileName } = body as { fileName: string };
            const made = upload(fileName.replace(".jpg", ""), {
                status: "uploading",
                receivedBytes: 0
            });

            there.push(made);
            return made;
        }

        if (path.includes("/content")) {
            there = there.map(u => (path.includes(u.id) ? { ...u, status: outcome } : u));
            return { receivedBytes: 3, status: "checking" };
        }

        if (path.endsWith("/copy")) {
            const made = upload("copy", { status: "checking" });

            there.push({ ...made, status: "received" });
            return made;
        }

        if (init?.method === "DELETE") {
            there = there.filter(u => !path.includes(u.id));
            return null;
        }

        return {
            usedBytes: 0,
            allowedBytes: null,
            maxFileBytes: 100,
            chunkBytes: 8,
            extensions: [".jpg"],
            uploads: there
        };
    });

    render(() => (
        <ApiProvider client={client}>
            <AuthContext value={signedInAs("anna", [], admin)}>
                <CategoryUploads categoryId={id("hike")} />
                <UploadPanel />
            </AuthContext>
        </ApiProvider>
    ));

    return asked;
};

const choose = async (...names: string[]) => {
    fireEvent.change(await screen.findByLabelText("Files to upload"), {
        target: { files: names.map(name => new File(["abc"], name)) }
    });
};

const panel = () => screen.findByRole("region", { name: "Uploads" });

test("offers nothing to anybody but an admin so far", async () => {
    const asked = mount({ admin: false });

    await waitFor(() => expect(asked).toHaveLength(1));
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(asked).toEqual([`GET categories/${id("hike")}/submissions`]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("new files go straight up, and are then listed as not shown yet", async () => {
    const asked = mount();

    await choose("a.jpg", "b.jpg", "c.jpg");

    await waitFor(async () => expect(await panel()).toHaveTextContent("Uploaded"), {
        timeout: 4000
    });
    expect(await panel()).toHaveTextContent("3 files");
    expect(asked.filter(a => a.startsWith("PUT"))).toHaveLength(3);
    expect(await screen.findByText("3 files you uploaded are not shown here yet")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
        expect(screen.queryByRole("region", { name: "Uploads" })).not.toBeInTheDocument()
    );
});

test("asks about those in another category, and leaves out what is here", async () => {
    const other = { answer: "elsewhere", uploadId: id("b"), categoryName: "Beach" } as const;
    const asked = mount({ answers: { "a.jpg": { answer: "here" }, "b.jpg": other } });

    await choose("a.jpg", "b.jpg", "notes.txt");

    const dialog = await screen.findByRole("dialog", { name: "Upload" });

    expect(dialog).toHaveTextContent("1 file is in this category already.");
    expect(dialog).toHaveTextContent("You already uploaded 1 file to Beach.");
    expect(dialog).not.toHaveTextContent("b.jpg");
    expect(dialog).toHaveTextContent("notes.txt: not a kind of photo or video this can take");
    // nothing to send unless they say so
    expect(within(dialog).getByRole("button", { name: "Upload" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Leave it out" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "Add a copy here too" }));
    fireEvent.click(await screen.findByRole("button", { name: "Upload 1 file" }));

    await waitFor(() => expect(asked).toContain(`POST uploads/${id("b")}/copy`));
    expect(asked.some(a => a.startsWith("PUT"))).toBe(false);
});

test("moves those in another category here instead", async () => {
    const other = (name: string) =>
        ({
            answer: "elsewhere",
            uploadId: id(name),
            categoryId: id("beach"),
            categoryName: "Beach",
            mediaId: id(`${name}-photo`),
            canMove: true
        }) as const;
    const asked = mount({ answers: { "b.jpg": other("b"), "c.jpg": other("c") } });

    await choose("a.jpg", "b.jpg", "c.jpg");
    fireEvent.click(await screen.findByRole("radio", { name: "Move them here" }));
    fireEvent.click(await screen.findByRole("button", { name: "Upload 3 files" }));

    await waitFor(() => expect(asked).toContain(`POST categories/${id("beach")}/media/move`));
    expect(asked.filter(a => a.includes("/move"))).toHaveLength(1);
    await waitFor(() => expect(asked.filter(a => a.startsWith("PUT"))).toHaveLength(1));
    expect(asked.some(a => a.endsWith("/copy"))).toBe(false);
});

test("keeps on the screen what could not be moved", async () => {
    mount({
        answers: {
            "b.jpg": {
                answer: "elsewhere",
                uploadId: id("b"),
                categoryId: id("beach"),
                categoryName: "Beach",
                mediaId: id("photo"),
                canMove: true
            }
        },
        refuse: "/media/move"
    });

    await choose("b.jpg");
    fireEvent.click(await screen.findByRole("radio", { name: "Move it here" }));
    fireEvent.click(await screen.findByRole("button", { name: "Upload 1 file" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only for some groups.");
    expect(screen.getByText("You already uploaded 1 file to Beach.")).toBeInTheDocument();
});

test("one in no category is added here without being sent or asked about", async () => {
    const asked = mount({
        answers: { "a.jpg": { answer: "unfiled", uploadId: id("a"), mediaId: id("photo") } }
    });

    await choose("a.jpg");

    await waitFor(() => expect(asked).toContain(`POST categories/${id("hike")}/media`));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(asked).not.toContain("POST uploads");
});

test("says so when one turned out to be here already, and has it put away", async () => {
    const asked = mount({ outcome: "duplicate" });

    await choose("a.jpg");

    expect(
        await screen.findByText("1 file you had in this category already.", undefined, {
            timeout: 4000
        })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(asked).toContain(`DELETE uploads/${id("a")}`));
});

test("something half sent can be thrown away", async () => {
    const asked = mount({
        uploads: [
            upload("clip", { status: "uploading", receivedBytes: 1 }),
            upload("elsewhere", { categoryId: id("beach") })
        ]
    });

    fireEvent.click(await screen.findByText("1 file you uploaded is not shown here yet"));
    expect(screen.getByText(/33% arrived/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Discard clip.jpg" }));
    fireEvent.click(await screen.findByRole("button", { name: "Discard" }));

    await waitFor(() => expect(asked).toContain(`DELETE uploads/${id("clip")}`));
    await waitFor(() => expect(screen.queryByText(/not shown here yet/)).not.toBeInTheDocument());
});

// as the browser hands it over: a file, or a folder by what is in it
interface Dropped {
    name: string;
    inside?: Dropped[];
}

const entry = ({ name, inside }: Dropped): object => {
    // some at a time, and then none
    const some = [inside?.slice(0, 1) ?? [], inside?.slice(1) ?? [], []];

    return inside
        ? {
              name,
              isFile: false,
              createReader: () => ({
                  readEntries: (done: (entries: object[]) => void) =>
                      done((some.shift() ?? []).map(entry))
              })
          }
        : {
              name,
              isFile: true,
              file: (done: (file: File) => void) => done(new File(["abc"], name))
          };
};

const drag = (type: "dragOver" | "drop", ...dropped: Dropped[]) =>
    fireEvent[type](document.body, {
        dataTransfer: {
            types: ["Files"],
            files: [],
            items: dropped.map(d => ({ kind: "file", webkitGetAsEntry: () => entry(d) }))
        }
    });

test("files and folders dropped on the page are sent", async () => {
    const asked = mount();

    await screen.findByRole("button", { name: "Upload" });
    drag("dragOver");
    expect(await screen.findByText("Drop to upload to this category")).toBeInTheDocument();

    drag(
        "drop",
        { name: "a.jpg" },
        {
            name: "trip",
            inside: [
                { name: ".DS_Store" },
                { name: "b.jpg" },
                { name: "day 2", inside: [{ name: "c.jpg" }] }
            ]
        }
    );

    await waitFor(async () => expect(await panel()).toHaveTextContent("3 files"), {
        timeout: 4000
    });
    expect(asked.filter(a => a.startsWith("PUT"))).toHaveLength(3);
    expect(screen.queryByText("Drop to upload to this category")).not.toBeInTheDocument();
});

test("a picture dragged from the page itself is not taken for a file", async () => {
    const asked = mount();

    await screen.findByRole("button", { name: "Upload" });
    fireEvent.dragStart(document.body);
    drag("dragOver");
    drag("drop", { name: "a.jpg" });
    fireEvent.dragEnd(document.body);
    await new Promise(resolve => setTimeout(resolve, 20));

    expect(screen.queryByText("Drop to upload to this category")).not.toBeInTheDocument();
    expect(asked).not.toContain("POST uploads/find");
});

test("says how far each is, and what could not be prepared", async () => {
    mount({
        uploads: [
            upload("a"),
            upload("b", { processing: "claimed" }),
            upload("c", { processing: "failed" }),
            upload("d", { status: "refused", reason: "unreadable" })
        ]
    });

    const rows = async (name: string) => (await screen.findByText(name)).closest("li");

    expect(await rows("a.jpg")).toHaveTextContent("Waiting to be prepared");
    expect(await rows("b.jpg")).toHaveTextContent("Being prepared");
    expect(await rows("c.jpg")).toHaveTextContent("It could not be prepared");
    expect(await rows("d.jpg")).toHaveTextContent("This is no photo or video that can be shown");
});

// what is asked again by itself is left to PreparationUtils; this is what follows from the answer
test("one that is ready is asked for in its category", async () => {
    const client = testQueryClient();
    const media = { queryKey: queryKeys.categories.media(id("hike")) };

    client.setQueryData(media.queryKey, [{ id: id("old") }]);
    mount({ uploads: [upload("a"), upload("b")], client });
    await screen.findByText("2 files you uploaded are not shown here yet");
    expect(client.getQueryState(media.queryKey)?.isInvalidated).toBe(false);

    client.setQueryData<UploadOverview>(queryKeys.uploads.all(), before => ({
        ...before!,
        uploads: [upload("b")]
    }));

    await waitFor(() => expect(client.getQueryState(media.queryKey)?.isInvalidated).toBe(true));
});
