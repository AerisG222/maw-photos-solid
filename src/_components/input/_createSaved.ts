import { createSignal } from "solid-js";

/*
   A switch that saves as it is pressed: it shows what was asked for at once, and goes back to
   what is stored if that was refused.
*/
export const createSaved = (
    stored: () => boolean,
    save: (value: boolean) => Promise<unknown>
): [value: () => boolean, change: (value: boolean) => void] => {
    const [wanted, setWanted] = createSignal<boolean>();

    const change = (value: boolean) => {
        setWanted(value);
        // saying why is up to whoever owns the mutation
        save(value).catch(() => setWanted(undefined));
    };

    const value = () => wanted() ?? stored();

    return [value, change];
};
