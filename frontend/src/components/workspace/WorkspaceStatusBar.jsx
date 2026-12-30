import { languages } from "./languages";

export default function WorkspaceStatusBar({ fs, room, position, settings, presence }) {
    const state =
        !fs.preview && fs.active && !fs.active.local && !fs.locked
            ? fs.active.liveError
                ? "Sync paused"
                : !fs.active.liveReady
                  ? "Waiting for sync"
                  : fs.active.livePending
                    ? "Saving live edits..."
                    : "Live saved"
            : fs.active?.local
              ? "Local copy"
              : fs.busy
                ? "Working…"
                : fs.files.some((f) => f.conflict)
                  ? "Revision conflict"
                  : fs.dirty.length
                    ? fs.dirty.length + " unsaved"
                    : fs.preview
                      ? "In memory only"
                      : "Saved";
    return (
        <footer>
            {fs.preview ? (
                <span>Local preview</span>
            ) : (
                <>
                    <span className="presence-status" data-status={presence.status}>
                        {presence.status}
                    </span>
                    {!fs.locked && <span>{room.status} room</span>}
                    {presence.count != null && <span>{presence.count} online</span>}
                </>
            )}
            <span>
                {fs.files.length} {fs.files.length === 1 ? "file" : "files"}
            </span>
            <strong role="status">{fs.error ? "Check files" : state}</strong>
            {fs.dirty.length > 0 && !state.endsWith("unsaved") && <span className="pending-edits">
                {fs.dirty.length} unsaved{presence?.status !== "Connected" && !fs.preview ? " · Keep this tab open" : ""}
            </span>}
            <span style={{ marginLeft: "auto" }}>
                {fs.active && "Ln " + position.lineNumber + ", Col " + position.column}
            </span>
            <span>Spaces: {settings.tabSize}</span>
            <span>UTF-8</span>
            <span>{languages[fs.active?.language]?.label}</span>
        </footer>
    );
}
