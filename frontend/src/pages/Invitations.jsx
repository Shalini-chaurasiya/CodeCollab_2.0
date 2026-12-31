import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Copy, MailPlus, Send } from "lucide-react";
import { Pages, Stamp, State } from "../components/Inbox";
import { useInbox, useAction } from "../hooks/useInbox";

function Composer({ done }) {
    const { data, error } = useInbox("/choices");
    const [kind, choose] = useState("project");
    const { run, busy, message } = useAction(() => {});
    const options =
        kind === "project"
            ? data?.projects
            : data?.rooms.filter((r) =>
                  kind === "room"
                      ? r.host
                      : kind === "lecture"
                        ? r.manager
                        : kind === "video"
                          ? r.video
                          : true,
              );
    return (
        <details>
            <summary>
                <MailPlus size={18} /> New invitation
            </summary>
            <form
                className="cc-tools"
                onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    run("post", "/invitations", Object.fromEntries(new FormData(form)), () => {
                        form.reset();
                        choose("project");
                        done();
                    });
                }}
            >
                <select
                    aria-label="Invitation type"
                    name="kind"
                    value={kind}
                    onChange={(e) => choose(e.target.value)}
                >
                    {Object.entries({
                        project: "Project",
                        room: "Room",
                        video: "Video call",
                        board: "Whiteboard",
                        lecture: "Live lecture",
                    }).map(([k, label]) => (
                        <option value={k} key={k}>
                            {label}
                        </option>
                    ))}
                </select>
                <select key={kind} required name="resource" aria-label="Destination">
                    <option value="">Select {kind === "project" ? "project" : "room"}</option>
                    {options?.map((item) => (
                        <option key={item._id} value={item._id}>
                            {item.name}
                        </option>
                    ))}
                </select>
                <input
                    aria-label="Recipient email"
                    type="email"
                    name="email"
                    required
                    maxLength={254}
                    placeholder="Member email"
                />
                <button className="primary" disabled={busy}>
                    <Send size={15} /> Send invitation
                </button>
            </form>
            <p>
                {["room", "project"].includes(kind)
                    ? "Send to a registered account. Only the recipient can accept."
                    : "Choose a participant already in this room."}
            </p>
            {(message || error) && <p role="alert">{message || error}</p>}
        </details>
    );
}
const destination = (row) =>
    row.kind === "project"
        ? "/dashboard/projects/" + row.resource
        : "/dashboard/rooms/" +
          row.resource +
          (row.kind === "room" ? "" : "/workspace?open=" + row.kind);
export default function Invitations() {
    const [params, update] = useSearchParams();
    const invite = params.get("invite");
    const [page, set] = useState(1);
    const [sent, direction] = useState(false);
    const [status, filter] = useState("");
    const feed = useInbox(
        "/invitations?" +
            new URLSearchParams({
                page: invite ? 1 : page,
                direction: sent && !invite ? "sent" : "received",
                status: invite ? "" : status,
                ...(invite ? { invite } : {}),
            }),
    );
    const { run, busy, message, say } = useAction(feed.reload);
    function switchTo(value) {
        direction(value);
        set(1);
        filter("");
        update({});
        say("");
    }
    return (
        <section className="cc-inbox">
            <h1>Invitations</h1>
            <Composer
                done={() => {
                    switchTo(true);
                    feed.reload();
                    say("Invitation sent.");
                }}
            />
            <div className="cc-tools">
                <button aria-pressed={!sent && !invite} onClick={() => switchTo(false)}>
                    Received
                </button>
                <button aria-pressed={sent} onClick={() => switchTo(true)}>
                    Sent
                </button>
                <select
                    aria-label="Invitation status"
                    value={status}
                    onChange={(e) => {
                        filter(e.target.value);
                        update({});
                        set(1);
                    }}
                >
                    <option value="">All statuses</option>
                    {["pending", "accepted", "declined", "cancelled", "expired"].map((x) => (
                        <option key={x}>{x}</option>
                    ))}
                </select>
            </div>
            {message && <p role="status">{message}</p>}
            <State feed={feed} empty="No invitations here." />
            {feed.data?.rows.map((row) => {
                const act = (action) => run("post", "/invitations/" + row._id, { action });
                return (
                    <article key={row._id}>
                        <MailPlus size={19} />
                        <div>
                            <strong>
                                {row.label} · {row.kind}
                            </strong>
                            <span>
                                {sent && !invite
                                    ? "To " + (row.recipient?.name || "Former user")
                                    : "From " + (row.sender?.name || "Former user")}{" "}
                                · {row.status}
                            </span>
                            {row.status === "pending" ? "Expires " : "Sent "}
                            <Stamp at={row.status === "pending" ? row.expiresAt : row.createdAt} />
                        </div>
                        {row.status === "pending" && (
                            <>
                                {sent && !invite ? (
                                    <button disabled={busy} onClick={() => act("cancel")}>
                                        Cancel
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            className="primary"
                                            disabled={busy}
                                            onClick={() => act("accept")}
                                        >
                                            Accept
                                        </button>
                                        <button disabled={busy} onClick={() => act("decline")}>
                                            Decline
                                        </button>
                                    </>
                                )}
                                <button
                                    aria-label="Copy invitation link"
                                    title="Copy invitation link"
                                    onClick={async () => {
                                        try {
                                            await navigator.clipboard.writeText(
                                                location.origin +
                                                    "/dashboard/invitations?invite=" +
                                                    row._id,
                                            );
                                            say("Recipient-only link copied.");
                                        } catch {
                                            say("Clipboard unavailable.");
                                        }
                                    }}
                                >
                                    <Copy size={16} />
                                </button>
                            </>
                        )}
                        {row.status === "accepted" && (
                            <Link className="cc-more" to={destination(row)}>
                                Open →
                            </Link>
                        )}
                    </article>
                );
            })}
            <Pages page={page} set={set} more={feed.data?.more} />
        </section>
    );
}
