import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useInbox } from "../hooks/useInbox";
import { Pages, Stamp, State } from "../components/Inbox";
export default function Activity({ compact = false }) {
    const [scope, show] = useState("");
    const [category, filter] = useState("");
    const [query, search] = useState("");
    const [q, commit] = useState("");
    const [page, set] = useState(1);
    useEffect(() => {
        const t = setTimeout(() => commit(query), 250);
        return () => clearTimeout(t);
    }, [query]);
    const feed = useInbox("/activity?" + new URLSearchParams({ page, q, scope, category }));
    return (
        <section className="cc-inbox">
            <div className="cc-tools">
                {compact ? (
                    <>
                        <h2>Recent Activity</h2>
                        <Link className="cc-more" to="/dashboard/activity">
                            View all →
                        </Link>
                    </>
                ) : (
                    <h1>Recent Activity</h1>
                )}
            </div>
            {!compact && (
                <div className="cc-tools">
                    <input
                        type="search"
                        aria-label="Search activity"
                        maxLength={80}
                        value={query}
                        placeholder="Search events or resources"
                        onChange={(e) => {
                            search(e.target.value);
                            set(1);
                        }}
                    />
                    <select
                        aria-label="Activity scope"
                        value={scope}
                        onChange={(e) => {
                            show(e.target.value);
                            set(1);
                        }}
                    >
                        <option value="">Everyone</option>
                        <option value="personal">Personal</option>
                        <option value="shared">Shared</option>
                    </select>
                    <select
                        aria-label="Activity category"
                        value={category}
                        onChange={(e) => {
                            filter(e.target.value);
                            set(1);
                        }}
                    >
                        <option value="">All categories</option>
                        {["Project", "Room", "File", "History", "Lecture", "Permission"].map(
                            (c) => (
                                <option key={c}>{c}</option>
                            ),
                        )}
                    </select>
                </div>
            )}
            <State feed={feed} empty="No activity to show." />
            {feed.data?.rows.slice(0, compact ? 5 : 15).map((r) => (
                <article key={r._id}>
                    {r.actor?.avatar?.startsWith("https://") ? (
                        <img referrerPolicy="no-referrer" alt="" src={r.actor.avatar} />
                    ) : (
                        <b>{r.actor?.name?.[0] || "?"}</b>
                    )}
                    <Link
                        to={
                            r.room
                                ? "/dashboard/rooms/" + r.room
                                : "/dashboard/projects/" + r.project
                        }
                    >
                        <strong>
                            {r.actor?.name || "Former user"} {r.personal ? "(you)" : ""} ·{" "}
                            {r.description}
                        </strong>
                        <span>
                            {r.category} · {r.resourceName}
                        </span>
                        <Stamp at={r.createdAt} />
                    </Link>
                </article>
            ))}
            {!compact && <Pages page={page} set={set} more={feed.data?.more} />}
        </section>
    );
}
