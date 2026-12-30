import FileAvatars from "./FileAvatars";
import { Pin, X, Columns2, Ellipsis } from "lucide-react";
import { Tool } from "./Tools";
import { FileIcon } from "./FileExplorer";

export default function FileTabs({ activity, user, fs, modal, split, toggle }) {
    return (
        <div className="tabs">
            <div className="tablist">
                {fs.tabs.map((id) => {
                    const f = fs.files.find((row) => row._id === id);
                    if (!f) return null;
                    return (
                        <div
                            key={id}
                            draggable
                            onDragStart={(e) =>
                                e.dataTransfer.setData("application/x-collab-tab", id)
                            }
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                fs.reorder(e.dataTransfer.getData("application/x-collab-tab"), id);
                            }}
                            onDoubleClick={() => fs.togglePin(id)}
                            className={fs.active === f ? "tab selected" : "tab"}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                modal("Tab actions", f);
                            }}
                        >
                            <button onClick={() => fs.open(id)}>
                                {fs.pins.includes(id) && <Pin size={13} />}
                                <FileIcon file={f} />
                                {f.name}
                                <FileAvatars file={f} activity={activity} user={user} />
                                {f.content !== f.saved && <i title="Unsaved" />}
                            </button>
                            <Tool
                                label={"Close " + f.name}
                                icon={X}
                                onClick={() => fs.close([id])}
                            />
                        </div>
                    );
                })}
            </div>
            <Tool label="Split editor" active={split} icon={Columns2} onClick={toggle} />
            <Tool
                label="Tab actions"
                icon={Ellipsis}
                onClick={() => modal("Tab actions", fs.active)}
            />
        </div>
    );
}
