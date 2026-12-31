import { pdfSlide, codeSlide, exportLesson } from "./lessonMedia";
import { useRef, useState, useEffect } from "react";
import { GripVertical } from "lucide-react";

export function Palette({ children }) {
    const ref = useRef(null),
        drag = useRef(null);
    function dock() {
        ref.current?.removeAttribute("style");
    }
    useEffect(() => {
        window.addEventListener("resize", dock);
        document.addEventListener("fullscreenchange", dock);
        return () => {
            window.removeEventListener("resize", dock);
            document.removeEventListener("fullscreenchange", dock);
        };
    }, []);
    return (
        <div className="board-bar palette" ref={ref}>
            <button
                className="grip"
                title="Drag toolbar · double-click to dock"
                aria-label="Move toolbar"
                onDoubleClick={dock}
                onPointerDown={(e) => {
                    const rect = ref.current.getBoundingClientRect();
                    drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
                    e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const bar = ref.current,
                        parent = bar.parentElement.getBoundingClientRect();
                    const x = Math.max(
                        0,
                        Math.min(
                            parent.width - bar.offsetWidth,
                            e.clientX - parent.left - drag.current.dx,
                        ),
                    );
                    const y = Math.max(
                        0,
                        Math.min(
                            parent.height - bar.offsetHeight,
                            e.clientY - parent.top - drag.current.dy,
                        ),
                    );
                    Object.assign(bar.style, {
                        position: "absolute",
                        left: x + "px",
                        transform: "none",
                        top: y + "px",
                        zIndex: 4,
                    });
                }}
                onLostPointerCapture={() => {
                    drag.current = null;
                }}
            >
                <GripVertical size={18} />
            </button>
            {children}
        </div>
    );
}

export function Teaching({ studio, members, follow, setFollow, page, report }) {
    const { info, call } = studio;
    const [show, display] = useState(false);
    async function send(action, target) {
        try {
            await call("/teaching", { action, target, page });
            report("");
        } catch (e) {
            report(e.message);
        }
    }
    if (!info.manager)
        return (
            <>
                <button aria-pressed={follow} onClick={() => setFollow(!follow)}>
                    {follow ? "Following teacher" : "Follow teacher"}
                </button>
                {info.teaching && !info.viewer && !info.canWrite && (
                    <button disabled={info.requested} onClick={() => send("request")}>
                        {info.requested ? "Requested" : "Ask to write"}
                    </button>
                )}
            </>
        );
    return (
        <>
            <button onClick={() => display(!show)} aria-expanded={show}>
                Class {info.requests?.length || ""}
            </button>
            {show && (
                <div className="class-menu">
                    <button onClick={() => send(info.teaching ? "open" : "restrict")}>
                        {info.teaching ? "Allow everyone" : "Teacher only"}
                    </button>
                    <button onClick={() => send("present")}>Present page {page}</button>
                    <small>Followers see page {info.lessonPage || 1}</small>
                    {[...info.requests, ...info.writers].map((id) => (
                        <div key={id}>
                            <span>
                                {members.find((m) => String(m.id) === id)?.name ||
                                    "Member " + id.slice(-4)}
                            </span>
                            {info.requests.includes(id) && (
                                <button onClick={() => send("allow", id)}>Allow</button>
                            )}
                            <button onClick={() => send("deny", id)}>
                                {info.requests.includes(id) ? "Dismiss" : "Revoke"}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}

export function Material({
    call,
    page,
    editor,
    manager,
    report,
    render,
    paper,
    img,
    blocked,
    wait,
}) {
    const file = useRef(null);
    async function run(task) {
        wait(true);
        report("");
        try {
            await task();
        } catch (e) {
            report(e.message);
        } finally {
            wait(false);
        }
    }
    function share(create) {
        run(async () => {
            const image = await create();
            if (
                image === undefined ||
                !confirm(
                    image
                        ? "Share this snapshot with the room and replace the background on page " +
                              page +
                              "?"
                        : "Remove this shared background?",
                )
            )
                return;
            await call("/slides/" + page, { image });
        });
    }
    return (
        <>
            {manager && (
                <>
                    <input
                        ref={file}
                        type="file"
                        accept="application/pdf"
                        hidden
                        onChange={(e) => {
                            const f = e.target.files[0];
                            e.target.value = "";
                            if (f) share(() => pdfSlide(f));
                        }}
                    />
                    <button disabled={blocked} onClick={() => file.current.click()}>
                        Import PDF
                    </button>
                    <button disabled={blocked} onClick={() => share(() => codeSlide(editor))}>
                        Insert code
                    </button>
                    {img && (
                        <button disabled={blocked} onClick={() => share(() => "")}>
                            Remove slide
                        </button>
                    )}
                </>
            )}
            <button disabled={blocked} onClick={() => run(() => exportLesson(call, render, paper))}>
                Export PDF
            </button>
        </>
    );
}
