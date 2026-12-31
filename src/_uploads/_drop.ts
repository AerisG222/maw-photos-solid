import { createSignal, onSettled } from "solid-js";

// a folder answers with some of what is in it at a time, and with nothing once that was all
const readFolder = async (folder: FileSystemDirectoryEntry) => {
    const reader = folder.createReader();
    const entries: FileSystemEntry[] = [];

    for (;;) {
        const some = await new Promise<FileSystemEntry[]>((resolve, reject) =>
            reader.readEntries(resolve, reject)
        );

        if (some.length === 0) {
            return entries;
        }

        entries.push(...some);
    }
};

const filesOf = async (entry: FileSystemEntry): Promise<File[]> => {
    if (entry.isFile) {
        return [
            await new Promise<File>((resolve, reject) =>
                (entry as FileSystemFileEntry).file(resolve, reject)
            )
        ];
    }

    const files: File[] = [];

    for (const inside of await readFolder(entry as FileSystemDirectoryEntry)) {
        // what a computer keeps in a folder for itself, which nobody knows they dropped
        if (!inside.name.startsWith(".") && inside.name !== "Thumbs.db") {
            files.push(...(await filesOf(inside)));
        }
    }

    return files;
};

// everything that was dropped, with what is in folders, however deep
export const readDrop = async (data: DataTransfer) => {
    // taken before anything is waited for, as the browser empties it once the event is over
    const plain = [...data.files];
    const entries = [...data.items]
        .filter(item => item.kind === "file")
        .map(item => item.webkitGetAsEntry());

    if (entries.length === 0 || entries.some(entry => !entry)) {
        return plain;
    }

    return (await Promise.all(entries.map(entry => filesOf(entry!)))).flat();
};

/*
   Files dropped anywhere on the page, for as long as whoever asks is on it. Says whether some
   are being held over it.

   What is dragged from the page itself is left alone: to some browsers a picture is a file too.
*/
export const useFileDrop = (onDrop: (data: DataTransfer) => void) => {
    const [isOver, setIsOver] = createSignal(false);

    onSettled(() => {
        const listening = new AbortController();
        const { signal } = listening;
        let isOurs = false;

        const hasFiles = (evt: DragEvent) =>
            !isOurs && !!evt.dataTransfer && [...evt.dataTransfer.types].includes("Files");

        window.addEventListener("dragstart", () => (isOurs = true), { signal });
        window.addEventListener("dragend", () => (isOurs = false), { signal });
        window.addEventListener(
            "dragover",
            evt => {
                if (hasFiles(evt)) {
                    // or the browser opens the file in place of the app
                    evt.preventDefault();
                    evt.dataTransfer!.dropEffect = "copy";
                    setIsOver(true);
                }
            },
            { signal }
        );
        window.addEventListener(
            "dragleave",
            evt => {
                // out of the window, rather than from one thing on the page to another
                if (!evt.relatedTarget) {
                    setIsOver(false);
                }
            },
            { signal }
        );
        window.addEventListener(
            "drop",
            evt => {
                setIsOver(false);

                if (hasFiles(evt)) {
                    evt.preventDefault();
                    onDrop(evt.dataTransfer!);
                }
            },
            { signal }
        );

        return () => listening.abort();
    });

    return isOver;
};
