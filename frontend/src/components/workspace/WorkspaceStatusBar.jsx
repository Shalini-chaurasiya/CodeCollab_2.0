import { languages } from "./languages";

export default function WorkspaceStatusBar({ fs, room, position, settings }) {
    const state = fs.active?.local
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
            <span>{fs.preview ? "Local preview" : room.status + " room"}</span>
            <span>
                {fs.files.length} {fs.files.length === 1 ? "file" : "files"}
            </span>
            <strong>{fs.error ? "Check files" : state}</strong>
            <span style={{ marginLeft: "auto" }}>
                {fs.active && "Ln " + position.lineNumber + ", Col " + position.column}
            </span>
            <span>Spaces: {settings.tabSize}</span>
            <span>UTF-8</span>
            <span>{languages[fs.active?.language]?.label}</span>
        </footer>
    );
}
