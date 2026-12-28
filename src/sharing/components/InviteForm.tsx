import { Component, Show, createSignal } from "solid-js";

import { useInvite } from "../../_contexts/api/sharing";
import { InvitationLink } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { formatMoment } from "../../_models/utils/DateUtils";
import { buildInvitationLink } from "../../auth/invitationToken";

import CopyField from "../../_components/input/CopyField";
import Problem from "./Problem";

const MAX_EMAIL_LENGTH = 254;

/*
   Makes a link that lets one person in. The site sends nothing: whoever makes it passes it on
   however they usually talk to that person, which is also how that person knows it is real.
*/
const InviteForm: Component<{ groupId?: Uuid | undefined }> = props => {
    const invite = useInvite();
    const [email, setEmail] = createSignal("");
    const [link, setLink] = createSignal<InvitationLink>();

    const address = () => email().trim();
    const canSave = () => !invite.isPending && (address() === "" || address().includes("@"));

    const submit = () => {
        invite
            .mutate({
                ...(props.groupId ? { groupId: props.groupId } : {}),
                ...(address() ? { email: address() } : {})
            })
            .then(
                made => {
                    setLink(made);
                    // the next one is for somebody else
                    setEmail("");
                },
                // what went wrong is shown below
                () => undefined
            );
    };

    return (
        <div>
            <div class="flex flex-wrap items-end gap-2">
                <label class="min-w-60 grow text-sm">
                    Only for this email address, if you know the one they sign in with
                    <input
                        type="email"
                        class="input input-sm w-full"
                        maxlength={MAX_EMAIL_LENGTH}
                        placeholder="optional"
                        value={email()}
                        onInput={evt => setEmail(evt.currentTarget.value)}
                    />
                </label>
                <button
                    type="button"
                    class="btn btn-sm btn-primary btn-outline"
                    disabled={!canSave()}
                    onClick={submit}
                >
                    {link() ? "Make another link" : "Make a link"}
                </button>
            </div>

            <Show when={link()}>
                {link => (
                    <div class="mt-3">
                        <CopyField
                            label="Invitation link"
                            value={buildInvitationLink(link().token)}
                        />
                        <p class="mt-1 text-sm text-muted">
                            Send it yourself, to one person: it lets in whoever opens it first, and
                            works once, until {formatMoment(link().expires)}. It is not shown again.
                        </p>
                    </div>
                )}
            </Show>

            <Problem error={invite.error} />
        </div>
    );
};

export default InviteForm;
