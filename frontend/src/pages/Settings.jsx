import {
    UserRound,
    Shield,
    Bell,
    Code2,
    Video,
    LockKeyhole,
    Trash2,
    ChevronDown,
    ArrowUpRight,
    Mail,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, ShieldCheck } from "lucide-react";
import EditorSettings from "../components/workspace/Settings";
import { useAccount } from "../hooks/useAccount";
import api from "../services/api";
import "./account.css";

function Proof({ data }) {
    return data.methods.password ? (
        <label>
            Current password
            <input
                type="password"
                autoComplete="current-password"
                name="currentPassword"
                required
            />
        </label>
    ) : (
        <p>Use your provider to sign in again if more than five minutes have passed.</p>
    );
}
function SecurityForm({
    account,
    path,
    children,
    label,
    reload = true,
    danger = false,
    method = "post",
}) {
    return (
        <form
            onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const result = await account.save(
                    path,
                    Object.fromEntries(new FormData(form)),
                    method,
                    reload ? "Saved." : "Verification code sent. Check the new address.",
                );
                if (result) {
                    form.reset();
                    if (method === "delete") location.replace("/login");
                    else if (reload) location.reload();
                }
            }}
        >
            {children}
            <Proof data={account.data} />
            <button className={danger ? "danger" : "accent"} disabled={account.busy}>
                {label}
            </button>
        </form>
    );
}
function Security({ account }) {
    const { data, busy } = account;
    return (
        <>
            <h2>Sign-in methods</h2>
            {["google", "github"].map((name) => (
                <div key={name}>
                    <strong>
                        {name === "google" ? "Google" : "GitHub"} ·{" "}
                        {data.methods[name] ? "Connected" : "Not connected"}
                    </strong>
                    {data.methods[name] && data.methods.password && (
                        <SecurityForm account={account} path="/unlink" label="Disconnect">
                            <input type="hidden" name="provider" value={name} />
                        </SecurityForm>
                    )}
                </div>
            ))}
            <p>
                To link a provider, set a password first. Sign out, choose the provider on the login
                screen and confirm with your password using the same verified email. Keep at least
                one sign-in method.
            </p>
            <div className="ac-divider" />
            <h2>{data.methods.password ? "Change password" : "Add a password"}</h2>
            <SecurityForm account={account} path="/password" label="Save password">
                <label>
                    New password
                    <input
                        autoComplete="new-password"
                        type="password"
                        minLength={8}
                        required
                        name="password"
                    />
                </label>
            </SecurityForm>
            <h2>Sessions</h2>
            <p>Current sign-in · {new Date(data.session.signedIn).toLocaleString()}</p>
            <p>Session expires · {new Date(data.session.expires).toLocaleString()}</p>
            <p>This keeps the current browser signed in and invalidates older sign-ins.</p>
            <button
                disabled={busy}
                onClick={async () => {
                    if (await account.save("/revoke", {}, "post")) location.reload();
                }}
            >
                Sign out other sessions
            </button>
        </>
    );
}
function Preferences({ account, group }) {
    const editor = group === "editor";
    const privacy = group === "privacy";
    const [values, change] = useState({
        ...(editor ? EditorSettings.defaults : {}),
        ...account.data.settings[group],
    });
    const [devices, list] = useState([]);
    const [info, tell] = useState("");
    const labels = privacy
        ? {
              public: "Public profile at /u/username",
              showOrganization: "Show organization",
              showLocation: "Show location",
              showLinks: "Show social links",
              showSkills: "Show skills",
              invitations: "Accept direct collaboration invitations",
          }
        : {
              microphone: "Start calls with microphone on",
              camera: "Start video calls with camera on",
          };
    return (
        <>
            {editor ? (
                <>
                    <EditorSettings settings={values} set={change} />
                    <p>
                        Format on save runs on explicit saves for the active file when Monaco has a
                        formatter. Live collaboration still persists edits automatically.
                    </p>
                </>
            ) : (
                <>
                    {privacy ? (
                        <p>
                            Your workspace identity remains visible to collaborators. Set a username
                            before sharing your public profile.
                        </p>
                    ) : (
                        <>
                            <p>
                                No capture starts here. Devices with hidden labels may require
                                browser permission during a call. Saved devices are
                                browser-specific.
                            </p>
                            <button
                                onClick={async () => {
                                    try {
                                        const found =
                                            await navigator.mediaDevices.enumerateDevices();
                                        list(found);
                                        tell(
                                            "Device list refreshed. Select a device or keep the system default.",
                                        );
                                    } catch {
                                        tell("Device list unavailable. Check browser permissions.");
                                    }
                                }}
                            >
                                List available devices
                            </button>
                            <p>{info}</p>
                            {["audioinput", "videoinput"].map((kind) => (
                                <label key={kind}>
                                    {kind === "audioinput" ? "Microphone" : "Camera"}
                                    <select
                                        value={values[kind]}
                                        onChange={(e) =>
                                            change({ ...values, [kind]: e.target.value })
                                        }
                                    >
                                        <option value="">System default</option>
                                        {values[kind] &&
                                            !devices.some((d) => d.deviceId === values[kind]) && (
                                                <option value={values[kind]}>Saved device</option>
                                            )}
                                        {devices
                                            .filter((d) => d.kind === kind && d.deviceId)
                                            .map((d, i) => (
                                                <option key={d.deviceId} value={d.deviceId}>
                                                    {d.label || "Device " + (i + 1)}
                                                </option>
                                            ))}
                                    </select>
                                </label>
                            ))}
                        </>
                    )}
                    {Object.entries(labels).map(([key, label]) => (
                        <label key={key}>
                            <input
                                type="checkbox"
                                checked={values[key]}
                                onChange={(e) => change({ ...values, [key]: e.target.checked })}
                            />
                            {label}
                        </label>
                    ))}
                </>
            )}
            <button
                disabled={account.busy}
                className="accent"
                onClick={async () => {
                    if (await account.save("/preferences", { [group]: values })) {
                        if (group === "media")
                            for (const kind of ["audioinput", "videoinput"])
                                sessionStorage.removeItem("cc." + kind);
                    }
                }}
            >
                Save preferences
            </button>
        </>
    );
}
function Removal({ account }) {
    const owned = useAccount("/ownership");
    return (
        <>
            <h2>Delete account</h2>
            <p>
                Deletion permanently removes your sign-in, profile, private runs, inbox and
                invitations. Shared files, history, messages, shared output and activity remain with
                collaborators and can retain names. You cannot undo deletion.
            </p>
            <p>
                Transfer each owned project and hosted room first. Transfers take effect
                immediately. Only existing members are eligible. If none are available, invite a
                trusted collaborator first.
            </p>
            {!owned.data ? (
                owned.error ? (
                    <button onClick={owned.retry}>Retry ownership check</button>
                ) : (
                    <p>Checking ownership…</p>
                )
            ) : owned.data.length ? (
                owned.data.map((item) => (
                    <SecurityForm
                        key={item.id}
                        account={account}
                        path="/transfer"
                        label="Transfer ownership"
                    >
                        <strong>
                            {item.kind} · {item.name}
                        </strong>
                        <input type="hidden" name="kind" value={item.kind} />
                        <input type="hidden" name="id" value={item.id} />
                        <label>
                            New owner
                            <select name="target" required>
                                <option value="">Choose a collaborator</option>
                                {item.candidates.map((u) => (
                                    <option key={u._id} value={u._id}>
                                        {u.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Type TRANSFER
                            <input name="confirm" required pattern="TRANSFER" />
                        </label>
                    </SecurityForm>
                ))
            ) : (
                <SecurityForm
                    account={account}
                    path=""
                    label="Permanently delete my account"
                    method="delete"
                    danger
                >
                    <label>
                        Type DELETE MY ACCOUNT
                        <input name="confirm" pattern="DELETE MY ACCOUNT" required />
                    </label>
                </SecurityForm>
            )}
        </>
    );
}
export default function Settings() {
    const account = useAccount();
    const { data, error, feedback } = account;
    const [section, select] = useState("Account");
    const groups = { Editor: "editor", "Audio & video": "media", Privacy: "privacy" };
    return (
        <div className="cc-account account-settings">
            <h1>Settings</h1>
            <p>Manage your account and workspace preferences.</p>
            <div className="settings-layout">
                <nav aria-label="Settings sections">
                    {Object.entries({
                        Account: UserRound,
                        Security: Shield,
                        Notifications: Bell,
                        Editor: Code2,
                        "Audio & video": Video,
                        Privacy: LockKeyhole,
                    }).map(([label, Icon]) => (
                        <button
                            key={label}
                            aria-pressed={section === label}
                            onClick={() => select(label)}
                        >
                            <Icon size={17} />
                            {label}
                        </button>
                    ))}
                </nav>
                <div className="ac-panel" key={section}>
                    {feedback && <p role="status">{feedback}</p>}
                    {groups[section] && <h2>{section}</h2>}
                    {!data ? (
                        error ? (
                            <button onClick={account.retry}>Retry settings</button>
                        ) : (
                            <p>Loading settings…</p>
                        )
                    ) : (
                        <>
                            {section === "Account" && (
                                <>
                                    <h2>Account information</h2>
                                    <div className="identity-row">
                                        <div className="small-avatar">
                                            {data.profile.avatar ? (
                                                <img src={data.profile.avatar} alt="" />
                                            ) : (
                                                data.profile.name[0]
                                            )}
                                        </div>
                                        <div>
                                            <strong>{data.profile.name}</strong>
                                            <p>
                                                {data.profile.username
                                                    ? "@" + data.profile.username
                                                    : data.profile.role || "Developer"}
                                            </p>
                                        </div>
                                        <Link to="/dashboard/profile">
                                            Edit profile <ArrowUpRight size={15} />
                                        </Link>
                                    </div>
                                    <div className="ac-divider" />
                                    <h3>Email address</h3>
                                    <p>{data.email}</p>
                                    <details className="change-email">
                                        <summary>
                                            <Mail size={16} /> Change email{" "}
                                            <ChevronDown size={15} />
                                        </summary>
                                        <h4>1. Verify the new address</h4>
                                        <SecurityForm
                                            account={account}
                                            path="/email"
                                            label="Send verification code"
                                            reload={false}
                                        >
                                            <label>
                                                New email
                                                <input
                                                    name="email"
                                                    type="email"
                                                    autoComplete="email"
                                                    required
                                                />
                                            </label>
                                        </SecurityForm>
                                        <h4>2. Confirm the code</h4>
                                        <SecurityForm
                                            account={account}
                                            path="/email/confirm"
                                            label="Verify and update email"
                                        >
                                            <label>
                                                Verification code
                                                <input
                                                    name="code"
                                                    autoComplete="one-time-code"
                                                    required
                                                />
                                            </label>
                                        </SecurityForm>
                                    </details>
                                    <h3>Account data</h3>
                                    <p>
                                        Download a JSON copy of your profile, preferences and
                                        workspace metadata.
                                    </p>
                                    <a
                                        href={
                                            api.defaults.baseURL.replace(/\/$/, "") +
                                            "/account/export"
                                        }
                                        download
                                    >
                                        <Download size={16} /> Export account data
                                    </a>
                                    <details className="account-removal">
                                        <summary>
                                            <Trash2 size={16} /> Delete account <ChevronDown size={15} />
                                        </summary>
                                        <Removal account={account} />
                                    </details>
                                </>
                            )}
                            {section === "Security" && <Security account={account} />}
                            {section === "Notifications" && (
                                <>
                                    <h2>Notification preferences</h2>
                                    <Link to="/dashboard/notifications">
                                        <ShieldCheck size={17} /> Manage alerts, badge and sound in
                                        the notification center
                                    </Link>
                                </>
                            )}
                            {groups[section] && (
                                <Preferences
                                    key={section}
                                    group={groups[section]}
                                    account={account}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
