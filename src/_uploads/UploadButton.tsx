import { Component, For, Show, createSignal, useContext } from "solid-js";
import { useQueryClient } from "@tanstack/solid-query";

import { AuthContext } from "../_contexts/AuthContext";
import { describeRefusal } from "../_contexts/api/ApiError";
import { uploadsQueryOptions } from "../_contexts/api/_uploadQueries";
import { useAddToCategory, useMoveToCategory } from "../_contexts/api/sharing";
import { createUploadApi } from "../_contexts/api/uploads";
import { plural } from "../_models/Sharing";
import { Uuid } from "../_models/Uuid";
import { showNotice } from "../_components/notice/notices";
import Dialog from "../_components/overlay/Dialog";
import RadioGroup from "../_components/input/RadioGroup";
import { readDrop, useFileDrop } from "./_drop";
import { explain } from "../sharing/components/_explain";
import { ChosenFile, findUploads, inOrder, whyNot } from "./_prepare";
import { FileToSend, enqueue } from "./_queue";

type Choice = "skip" | "move" | "send";

const SHOWN = 5;

interface Refused {
    name: string;
    reason: string;
}

// what there is to say or ask before sending
interface Findings {
    chunkBytes: number;
    ready: ChosenFile[];
    here: number;
    // photos already, in no category, so this one may as well have them
    unfiled: ChosenFile[];
    elsewhere: ChosenFile[];
    maybe: ChosenFile[];
    refused: Refused[];
}

const toSend =
    (copy: boolean) =>
    ({ file, candidate, match }: ChosenFile): FileToSend => ({
        file,
        candidate,
        resume: match.answer === "resume" ? match.uploadId : null,
        copyOf: copy ? match.uploadId : null
    });

const itOrThem = (count: number) => (count === 1 ? "it" : "them");
const isOrAre = (count: number) => (count === 1 ? "is" : "are");

// where they are, rather than their names: what a phone calls a photo tells nobody which it is
const countByCategory = (files: readonly ChosenFile[]) => {
    const counts = new Map<string, number>();

    for (const { match } of files) {
        const name = match.categoryName ?? "another category";

        counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    return [...counts];
};

// the photos they are, once each: the same file can be chosen under two names
const mediaIds = (files: readonly ChosenFile[]) => [
    ...new Set(files.flatMap(f => f.match.mediaId ?? []))
];

// the first few of what can be very many
const Names: Component<{ names: readonly string[] }> = props => (
    <ul class="ml-4 list-disc text-sm text-muted">
        <For each={props.names.slice(0, SHOWN)}>{name => <li class="break-words">{name}</li>}</For>
        <Show when={props.names.length > SHOWN}>
            <li>and {(props.names.length - SHOWN).toLocaleString()} more</li>
        </Show>
    </ul>
);

/*
   Choosing files to send to a category. Goes straight on where there is nothing to say; it asks
   about those the reader has in another category, as a photo is only ever in one.
*/
const UploadButton: Component<{ categoryId: Uuid }> = props => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();
    const api = createUploadApi(getToken);
    const add = useAddToCategory();
    const move = useMoveToCategory();

    const [looking, setLooking] = createSignal<{ at: number; of: number }>();
    const [findings, setFindings] = createSignal<Findings>();
    const [problem, setProblem] = createSignal<string>();
    const [elsewhere, setElsewhere] = createSignal<Choice>("skip");
    const [isStarting, setIsStarting] = createSignal(false);
    const [maybe, setMaybe] = createSignal<Choice>("skip");

    let input: HTMLInputElement | undefined;
    let abort = new AbortController();

    const close = () => {
        abort.abort();
        setLooking(undefined);
        setFindings(undefined);
        setProblem(undefined);
    };

    /*
       Photos that only have to be put here. Each category's by themselves, as one that can not be
       moved keeps the others of its category where they are, and has nothing to do with the rest.
    */
    const bringHere = async (found: Findings, doMove: boolean) => {
        const categoryId = props.categoryId;
        const left = { unfiled: found.unfiled, elsewhere: doMove ? found.elsewhere : [] };
        let error: unknown;

        if (found.unfiled.length > 0) {
            try {
                await add.mutate({ id: categoryId, mediaIds: mediaIds(found.unfiled) });
                left.unfiled = [];
            } catch (e) {
                error = e;
            }
        }

        for (const from of new Set(left.elsewhere.map(f => f.match.categoryId!))) {
            const isFrom = (f: ChosenFile) => f.match.categoryId === from;

            try {
                await move.mutate({
                    id: from,
                    mediaIds: mediaIds(left.elsewhere.filter(isFrom)),
                    categoryId
                });
                left.elsewhere = left.elsewhere.filter(f => !isFrom(f));
            } catch (e) {
                error = e;
            }
        }

        return error ? { ...left, error } : undefined;
    };

    const start = async (found: Findings, copies: Choice, unsure: Choice) => {
        const categoryId = props.categoryId;
        const files = [
            ...found.ready.map(toSend(false)),
            ...(copies === "send" ? found.elsewhere.map(toSend(true)) : []),
            ...(unsure === "send" ? found.maybe.map(toSend(false)) : [])
        ];

        setProblem(undefined);
        setIsStarting(true);

        const left = await bringHere(found, copies === "move");

        setIsStarting(false);
        close();

        if (files.length > 0) {
            enqueue(categoryId, files, { api, queryClient, chunkBytes: found.chunkBytes });
        }

        // what was refused stays on the screen, to do something else with
        if (left) {
            setFindings({
                ...found,
                ready: [],
                here: 0,
                unfiled: left.unfiled,
                elsewhere: left.elsewhere,
                maybe: [],
                refused: []
            });
            setProblem(explain(left.error));
        }
    };

    const choose = async (files: readonly File[]) => {
        const categoryId = props.categoryId;
        const { signal } = (abort = new AbortController());

        setElsewhere("skip");
        setMaybe("skip");
        setLooking({ at: 0, of: files.length });

        try {
            const overview = await queryClient.fetchQuery(uploadsQueryOptions(getToken));
            const refused: Refused[] = [];
            const usable = files.filter(file => {
                const reason = whyNot(file, overview);

                if (reason) {
                    refused.push({ name: file.name, reason });
                }

                return !reason;
            });
            const chosen = await findUploads(
                api,
                categoryId,
                inOrder(usable),
                at => setLooking({ at, of: usable.length }),
                signal
            );
            const answered = (...answers: ChosenFile["match"]["answer"][]) =>
                chosen.filter(c => answers.includes(c.match.answer));

            const found: Findings = {
                chunkBytes: overview.chunkBytes,
                ready: answered("send", "resume"),
                here: answered("here").length,
                unfiled: answered("unfiled"),
                elsewhere: answered("elsewhere"),
                maybe: answered("maybe"),
                refused
            };

            signal.throwIfAborted();

            if (found.ready.length + found.unfiled.length === files.length) {
                await start(found, "skip", "skip");
            } else {
                setLooking(undefined);
                setFindings(found);
            }
        } catch (error) {
            if (!signal.aborted) {
                setProblem(
                    error instanceof DOMException
                        ? "One of these files could not be read."
                        : describeRefusal(error)
                );
            }
        }
    };

    const isOver = useFileDrop(data => {
        // one lot at a time: there is a question on the screen about the one before
        if (looking() || findings()) {
            return;
        }

        readDrop(data).then(
            files => {
                if (files.length > 0) {
                    void choose(files);
                }
            },
            () => showNotice("What you dropped could not be read.")
        );
    });

    // if only by choosing to
    const isAnyUsable = (found: Findings) =>
        found.ready.length + found.unfiled.length + found.elsewhere.length + found.maybe.length > 0;

    const sendable = (found: Findings) =>
        found.ready.length +
        found.unfiled.length +
        (elsewhere() !== "skip" ? found.elsewhere.length : 0) +
        (maybe() === "send" ? found.maybe.length : 0);

    return (
        <>
            <input
                ref={el => (input = el)}
                type="file"
                multiple
                // heic by its type as well, or an iphone turns those into jpegs
                accept="image/heic,image/heif,.jpg,.jpeg,.heic,.heif,.png,.webp,.avif,.mov,.mp4"
                class="hidden"
                aria-label="Files to upload"
                onChange={evt => {
                    const files = [...(evt.currentTarget.files ?? [])];

                    // or choosing the same ones again would be no change
                    evt.currentTarget.value = "";

                    if (files.length > 0) {
                        void choose(files);
                    }
                }}
            />
            <button type="button" class="btn btn-sm btn-primary" onClick={() => input?.click()}>
                <span class="icon-[ic--round-upload] size-4" aria-hidden="true" />
                Upload
            </button>
            {/* there is no dropping files on a phone, so nothing is said about it there */}
            <span class="ml-2 hidden text-sm text-muted md:inline">or drop files here</span>

            <Show when={isOver() && !looking() && !findings()}>
                {/* lets the drop through to the page, or it would be over this and not over it in turn */}
                <div class="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <p class="rounded-box border-2 border-dashed border-primary bg-base-100 p-8 text-lg font-bold elev-overlay">
                        Drop to upload to this category
                    </p>
                </div>
            </Show>

            <Show when={looking()}>
                {at => (
                    <Dialog open title="Looking at Your Files" error={problem()} onClose={close}>
                        <p class="my-2 text-sm text-muted">
                            So that nothing you have here already is sent again.
                        </p>
                        <progress
                            class="progress progress-primary w-full"
                            aria-label="Files looked at"
                            value={at().at}
                            max={at().of}
                        />
                        <p class="text-sm">
                            {at().at.toLocaleString()} of {plural(at().of, "file")}
                        </p>
                    </Dialog>
                )}
            </Show>

            <Show when={findings()}>
                {found => (
                    <Dialog
                        open
                        title="Upload"
                        error={problem()}
                        cancelLabel={isAnyUsable(found()) ? undefined : "Close"}
                        onClose={close}
                        actions={
                            <Show when={isAnyUsable(found())}>
                                <button
                                    type="button"
                                    class="btn btn-sm btn-primary"
                                    disabled={sendable(found()) === 0 || isStarting()}
                                    onClick={() => void start(found(), elsewhere(), maybe())}
                                >
                                    {sendable(found()) === 0
                                        ? "Upload"
                                        : `Upload ${plural(sendable(found()), "file")}`}
                                </button>
                            </Show>
                        }
                    >
                        <div class="flex flex-col gap-4">
                            <Show when={found().here > 0}>
                                <p>
                                    {plural(found().here, "file")} {isOrAre(found().here)} in this
                                    category already.
                                </p>
                            </Show>

                            <Show when={found().unfiled.length > 0}>
                                <p>
                                    You already uploaded {plural(found().unfiled.length, "file")}{" "}
                                    that {isOrAre(found().unfiled.length)} in no category now.{" "}
                                    {found().unfiled.length === 1 ? "It is" : "They are"} added
                                    here.
                                </p>
                            </Show>

                            <Show when={found().elsewhere.length > 0}>
                                <div>
                                    <For each={countByCategory(found().elsewhere)}>
                                        {([category, count]) => (
                                            <p>
                                                You already uploaded {plural(count, "file")} to{" "}
                                                {category}.
                                            </p>
                                        )}
                                    </For>
                                    <p class="mt-1 text-sm text-muted">
                                        <Show when={found().elsewhere.every(f => f.match.canMove)}>
                                            Moving takes everything along, such as comments, and
                                            nobody sees it there any more.{" "}
                                        </Show>
                                        A copy is separate from then on: its comments, and who sees
                                        it, are those of this category.
                                    </p>
                                    <RadioGroup<Choice>
                                        title={`What to do with ${itOrThem(found().elsewhere.length)}`}
                                        groupName="elsewhere"
                                        itemArray={[
                                            {
                                                id: "skip",
                                                name: `Leave ${itOrThem(found().elsewhere.length)} out`
                                            },
                                            ...(found().elsewhere.every(f => f.match.canMove)
                                                ? [
                                                      {
                                                          id: "move" as const,
                                                          name: `Move ${itOrThem(found().elsewhere.length)} here`
                                                      }
                                                  ]
                                                : []),
                                            {
                                                id: "send",
                                                name: `Add ${found().elsewhere.length === 1 ? "a copy" : "copies"} here too`
                                            }
                                        ]}
                                        selectedValue={elsewhere()}
                                        onChange={setElsewhere}
                                    />
                                </div>
                            </Show>

                            <Show when={found().maybe.length > 0}>
                                <div>
                                    <p>
                                        You uploaded{" "}
                                        {found().maybe.length === 1
                                            ? "a file with the same name and size as this one"
                                            : "files with the same names and sizes as these"}
                                        , too large to compare:
                                    </p>
                                    <Names
                                        names={found().maybe.map(
                                            c => `${c.file.name}, in ${c.match.categoryName}`
                                        )}
                                    />
                                    <RadioGroup<Choice>
                                        title={`What to do with ${itOrThem(found().maybe.length)}`}
                                        groupName="maybe"
                                        itemArray={[
                                            {
                                                id: "skip",
                                                name: `Leave ${itOrThem(found().maybe.length)} out`
                                            },
                                            {
                                                id: "send",
                                                name: `Upload ${itOrThem(found().maybe.length)} anyway`
                                            }
                                        ]}
                                        selectedValue={maybe()}
                                        onChange={setMaybe}
                                    />
                                </div>
                            </Show>

                            <Show when={found().refused.length > 0}>
                                <div>
                                    <p>
                                        {plural(found().refused.length, "file")} can not be
                                        uploaded:
                                    </p>
                                    <Names
                                        names={found().refused.map(r => `${r.name}: ${r.reason}`)}
                                    />
                                </div>
                            </Show>
                        </div>
                    </Dialog>
                )}
            </Show>
        </>
    );
};

export default UploadButton;
