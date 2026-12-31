import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { Lock, Globe, CalendarDays, Pencil, MapPin, Building, Link2, Camera } from "lucide-react";
import { useAccount } from "../hooks/useAccount";
import "./account.css";

const labels = {
    name: "Full name",
    username: "Username",
    role: "Developer role",
    organization: "Organization",
    location: "Location",
    skills: "Skills separated by commas",
    github: "GitHub URL",
    linkedin: "LinkedIn URL",
    portfolio: "Portfolio URL",
};
function ImageInput({ kind, account }) {
    return (
        <div className="ac-row">
            <label className="ac-button">
                <Camera size={15} /> Change {kind}
                <input
                    type="file"
                    className="sr-only"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={account.busy}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) account.save("/images/" + kind, file, "put");
                    }}
                />
            </label>
            {account.data.profile[kind] && (
                <button
                    type="button"
                    disabled={account.busy}
                    onClick={() => account.save("/images/" + kind, null, "delete")}
                >
                    Remove {kind}
                </button>
            )}
        </div>
    );
}
function Metrics() {
    const { data, error, retry } = useAccount("/stats");
    if (!data)
        return error ? (
            <button onClick={retry}>Retry statistics</button>
        ) : (
            <p>Loading statistics…</p>
        );
    return (
        <div className="ac-panel">
            <h2>Collaboration overview</h2>
            <div className="ac-metrics">
                {Object.entries({
                    Projects: data.owned,
                    Shared: data.shared,
                    Hosted: data.hosted,
                    Joined: data.joined,
                    Executions: data.runs,
                    Checkpoints: data.checkpoints,
                }).map(([k, v]) => (
                    <div key={k}>
                        <strong>{v}</strong>
                        {k}
                    </div>
                ))}
            </div>
        </div>
    );
}
export default function Profile() {
    const { username } = useParams();
    const account = useAccount(username ? "/public/" + encodeURIComponent(username) : "");
    const [edit, editing] = useState(false);
    const { data, error, busy, feedback, save } = account;
    if (!data)
        return (
            <main className="cc-account">
                <p>{error ? "Profile is unavailable." : "Loading profile…"}</p>
                {error && <button onClick={account.retry}>Retry</button>}
            </main>
        );
    const p = username ? data : data.profile;
    async function submit(e) {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        values.skills = values.skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        if (await save("/profile", values)) editing(false);
    }
    return (
        <main className={"cc-account developer-profile " + (username ? "ac-public" : "")}>
            <Motion.section
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="ac-card"
            >
                <div className="ac-cover">
                    {p.cover ? (
                        <img alt="" src={p.cover} />
                    ) : (
                        <svg aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none">
                            {Array.from({ length: 29 }, (_, i) => (
                                <path
                                    key={i}
                                    d={`M-10 ${60 + i * 6} C210 ${320 - i * 6} 330 ${-80 + i * 9} 540 ${100 + i * 4} S840 ${-120 + i * 7} 1020 ${22 + i * 7}`}
                                    fill="none"
                                    stroke="#c6a9ff"
                                    strokeOpacity=".34"
                                />
                            ))}
                        </svg>
                    )}
                </div>
                <div className="ac-body">
                    <div className="ac-row ac-top">
                        <div className="ac-avatar">
                            {p.avatar ? (
                                <img src={p.avatar} referrerPolicy="no-referrer" alt="Profile" />
                            ) : (
                                p.name[0]
                            )}
                        </div>
                        {!username && (
                            <button className="accent" onClick={() => editing(!edit)}>
                                <Pencil size={15} />
                                {edit ? "Cancel" : "Edit profile"}
                            </button>
                        )}
                    </div>
                    <div className="ac-row profile-name">
                        <h1>{p.name}</h1>
                        {!username && (
                            <span className="privacy-tag">
                                {data.settings.privacy.public ? (
                                    <>
                                        <Globe size={13} />
                                        Public
                                    </>
                                ) : (
                                    <>
                                        <Lock size={13} />
                                        Private
                                    </>
                                )}
                            </span>
                        )}
                    </div>
                    <p>
                        {p.username && "@" + p.username + " · "}
                        {p.role || "Developer"}
                    </p>
                    <div className="ac-row">
                        {p.organization && (
                            <span>
                                <Building size={15} />
                                {p.organization}
                            </span>
                        )}
                        {p.location && (
                            <span>
                                <MapPin size={15} />
                                {p.location}
                            </span>
                        )}
                        <span>
                            <CalendarDays size={15} />
                            Joined {new Date(p.createdAt).toLocaleDateString()}
                        </span>
                    </div>
                    {feedback && <p role="status">{feedback}</p>}
                    {edit && !username ? (
                        <form onSubmit={submit}>
                            <p>JPEG, PNG or WebP up to 3 MiB. Image changes save immediately.</p>
                            <ImageInput kind="avatar" account={account} />
                            <ImageInput kind="cover" account={account} />
                            <div className="ac-grid">
                                {Object.entries(labels).map(([key, label]) => (
                                    <label key={key}>
                                        {label}
                                        <input
                                            name={key}
                                            type={
                                                ["github", "linkedin", "portfolio"].includes(key)
                                                    ? "url"
                                                    : "text"
                                            }
                                            required={["name", "username"].includes(key)}
                                            defaultValue={
                                                key === "skills" ? p.skills?.join(", ") : p[key]
                                            }
                                            placeholder={key === "username" ? "your-handle" : ""}
                                        />
                                    </label>
                                ))}
                            </div>
                            <label>
                                Biography
                                <textarea
                                    name="bio"
                                    maxLength={500}
                                    rows={4}
                                    defaultValue={p.bio}
                                />
                            </label>
                            <button className="accent" disabled={busy}>
                                Save profile
                            </button>
                        </form>
                    ) : (
                        <>
                            {(p.bio || p.skills?.length > 0 || !username) && (
                                <div className="ac-divider" />
                            )}
                            {(p.bio || !username) && (
                                <>
                                    <h3>About</h3>
                                    <p className="ac-bio">
                                        {p.bio ||
                                            "Add a short introduction to tell collaborators what you’re working on."}
                                    </p>
                                </>
                            )}
                            {p.skills?.length > 0 && <h3>Skills</h3>}
                            <div className="ac-row">
                                {p.skills?.map((s) => (
                                    <span key={s} className="ac-chip">
                                        {s}
                                    </span>
                                ))}
                            </div>
                            <div className="ac-row">
                                {["github", "linkedin", "portfolio"].map(
                                    (key) =>
                                        p[key] && (
                                            <a
                                                key={key}
                                                href={p[key]}
                                                rel="noopener noreferrer"
                                                target="_blank"
                                            >
                                                <Link2 size={15} />
                                                {labels[key].replace(" URL", "")}
                                            </a>
                                        ),
                                )}
                            </div>
                            {!username && (
                                <div className="ac-row">
                                    <Link to="/dashboard/settings">
                                        Privacy and account settings
                                    </Link>
                                    {data.settings.privacy.public && p.username && (
                                        <Link to={"/u/" + p.username}>View public profile</Link>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </Motion.section>
            {!username && <Metrics />}
        </main>
    );
}
