import { useEffect, useRef, useState } from "react";
import {
    Ruler,
    Compass,
    DraftingCompass,
    Presentation,
    FolderOpen,
    MonitorPlay,
    X,
    Hand,
    MousePointer2,
    Move,
    Keyboard,
    Pencil,
    Highlighter,
    Eraser,
    Minus,
    MoveUpRight,
    Square,
    Circle,
    Type,
    StickyNote,
    Pointer,
    Undo2,
    Redo2,
    Download,
    Maximize,
    ChevronRight,
    ChevronLeft,
    Trash2,
} from "lucide-react";
import "./board.css";
import { Extras, Live } from "./BoardLive";
import { useAudience } from "./useAudience";
import { bounds, pick, transform } from "./boardGeometry";
import { Palette, Teaching, Material } from "./Lecture";
import { instrument, loadSlide } from "./lessonMedia";
const tools = [
    ["select", "Select", MousePointer2],
    ["move", "Move", Move],
    ["draw", "Pen", Pencil],
    ["highlight", "Highlighter", Highlighter],
    ["erase", "Eraser", Eraser],
    ["line", "Line", Minus],
    ["arrow", "Arrow", MoveUpRight],
    ["box", "Rectangle", Square],
    ["ellipse", "Ellipse", Circle],
    ["keyboard", "Keyboard", Keyboard],
    ["text", "Text", Type],
    ["note", "Sticky note", StickyNote],
    ["ruler", "Ruler", Ruler],
    ["angle", "Protractor", DraftingCompass],
    ["compass", "Compass", Compass],
    ["laser", "Laser pointer", Pointer],
];
const palette = ["#f8fafc", "#bfa4ff", "#49ccff", "#4ae6af", "#ffda65", "#ff738a", "#151828"];
function draw(ctx, data) {
    const { type, points, color, label, width = 3, scale = 1, style = {}, angle = 0 } = data;
    if (angle) {
        const b = bounds(data),
            cx = b.x + b.w / 2,
            cy = b.y + b.h / 2;
        ctx.translate(cx, cy);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.translate(-cx, -cy);
    }
    const [x, y] = points[0],
        [a, b] = points.at(-1);
    if (scale !== 1 && ["text", "note"].includes(type)) {
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.translate(-x, -y);
    }
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = width;
    if (type === "highlight") {
        ctx.lineWidth = width * 5;
        ctx.globalAlpha = 0.36;
    }
    if (type === "erase") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = width * 6;
    }
    if (type === "text") {
        const size = style.size || 16 + width * 2;
        ctx.font =
            (style.italic ? "italic " : "") +
            (style.bold ? "bold " : "") +
            size +
            "px " +
            (style.font || "system-ui");
        ctx.textBaseline = "top";
        const lines = label.split("\n").map((l) => (style.bullets ? "• " + l : l)),
            max = Math.max(...lines.map((l) => ctx.measureText(l).width));
        lines.forEach((l, i) => {
            const w = ctx.measureText(l).width,
                left =
                    x +
                    (max - w) * (style.align === "right" ? 1 : style.align === "center" ? 0.5 : 0),
                top = y + i * (size + 4);
            ctx.fillText(l, left, top);
            if (style.underline) ctx.fillRect(left, top + size, w, 1.5);
            if (style.strike) ctx.fillRect(left, top + size * 0.55, w, 1.5);
        });
        return;
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    if (["angle", "compass", "ruler"].includes(type)) return instrument(ctx, type, x, y, a, b);
    if (type === "box") ctx.rect(x, y, a - x, b - y);
    else if (type === "ellipse")
        ctx.ellipse(
            (x + a) / 2,
            (y + b) / 2,
            Math.abs(a - x) / 2,
            Math.abs(b - y) / 2,
            0,
            0,
            Math.PI * 2,
        );
    else if (type === "note") {
        ctx.fillRect(x, y, 210, 110);
        ctx.fillStyle = parseInt(color.slice(3, 5), 16) < 120 ? "#ffffff" : "#171529";
        ctx.font = "17px sans-serif";
        (label.match(/.{1,22}/g) || [])
            .slice(0, 5)
            .forEach((line, i) => ctx.fillText(line, x + 9, y + 24 + i * 19, 192));
        return;
    } else {
        ctx.moveTo(x, y);
        if (type === "arrow") {
            ctx.lineTo(a, b);
            const angle = Math.atan2(b - y, a - x);
            for (const d of [-0.5, 0.5]) {
                ctx.moveTo(a, b);
                ctx.lineTo(a - 18 * Math.cos(angle + d), b - 18 * Math.sin(angle + d));
            }
        } else if (["draw", "highlight", "erase"].includes(type)) {
            for (let i = 1; i < points.length - 1; i++) {
                const [px, py] = points[i],
                    [nx, ny] = points[i + 1];
                ctx.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
            }
            ctx.lineTo(a, b);
        } else for (const p of points) ctx.lineTo(...p);
    }
    ctx.stroke();
}

function render(canvas, items, current, paper, img) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 1200, 720);
    for (const row of [...items].sort((a, b) => (a.data.layer || 0) - (b.data.layer || 0))) {
        ctx.save();
        draw(ctx, row.data);
        ctx.restore();
    }
    if (current) {
        ctx.save();
        draw(ctx, current);
        ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    if (img) ctx.drawImage(img, 0, 0, 1200, 720);
    else if (paper === "Grid" || paper === "Ruled") {
        ctx.strokeStyle = "#c7d2ff12";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let n = 32; n < 1200; n += 32) {
            if (paper === "Grid") {
                ctx.moveTo(n + 0.5, 0);
                ctx.lineTo(n + 0.5, 720);
            }
            ctx.moveTo(0, n + 0.5);
            ctx.lineTo(1200, n + 0.5);
        }
        ctx.stroke();
    }
    ctx.fillStyle = paper === "White" ? "#fafafa" : paper === "Chalkboard" ? "#12342e" : "#101426";
    ctx.fillRect(0, 0, 1200, 720);
    ctx.restore();
}
function MoveOutline({ data }) {
    const b = bounds(data);
    return (
        <div
            aria-label="Moving object"
            className="board-selection"
            style={{
                pointerEvents: "none",
                left: b.x / 12 + "%",
                top: b.y / 7.2 + "%",
                width: Math.max(10, b.w) / 12 + "%",
                height: Math.max(10, b.h) / 7.2 + "%",
                transform: "rotate(" + (data.angle || 0) + "deg)",
            }}
        />
    );
}
function Action({ title, icon: Icon, ...props }) {
    return (
        <button type="button" aria-label={title} title={title} {...props}>
            <Icon size={17} />
            {(title === "Export PNG" || title === "Clear page") && title}
        </button>
    );
}
export default function Board({ studio, editor, members, close }) {
    const [localPage, setPage] = useState(1);
    const [presenting, setPresenting] = useState(false);
    const [liveOpen, setLiveOpen] = useState(false);
    const [zoom, setZoom] = useState(() =>
        window.matchMedia("(max-width: 600px) and (orientation: portrait)").matches ? 1.75 : 1,
    );
    useEffect(() => {
        const phone = window.matchMedia("(max-width: 600px) and (orientation: portrait)");
        const adapt = () => setZoom(phone.matches ? 1.75 : 1);
        phone.addEventListener("change", adapt);
        return () => phone.removeEventListener("change", adapt);
    }, []);
    const [follow, setFollow] = useState(false);
    const page = follow ? studio.info.lessonPage || 1 : localPage;
    const clipboard = useRef([]);
    const [target, track] = useState("");
    const peers = useAudience(studio, page, target, setPage);
    function go(n) {
        track("");
        setFollow(false);
        setPage(n);
    }
    const [paper, background] = useState("Grid");
    const [width, size] = useState(3);
    const [type, choose] = useState("draw");
    const [color, paint] = useState("#bfa4ff");
    return (
        <Sheet
            key={page}
            {...{
                clipboard,
                peers,
                target,
                track,
                close,
                presenting,
                setPresenting,
                liveOpen,
                setLiveOpen,
                zoom,
                setZoom,
            }}
            editor={editor}
            members={members}
            follow={follow}
            setFollow={(value) => {
                setPage(page);
                setFollow(value);
            }}
            {...{ studio, page, go, paper, background, width, size, type, choose, color, paint }}
        />
    );
}
function Sheet({
    close,
    presenting,
    setPresenting,
    liveOpen,
    setLiveOpen,
    zoom,
    setZoom,
    clipboard,
    peers,
    target,
    track,
    editor,
    members,
    follow,
    setFollow,
    studio,
    page,
    go,
    paper,
    background,
    width,
    size,
    type,
    choose,
    color,
    paint,
}) {
    const { call, versions, socket, room, user, info } = studio;
    const canvas = useRef(null),
        last = useRef(0),
        stroke = useRef(null),
        laser = useRef(null);
    const [items, list] = useState([]),
        [label, write] = useState(""),
        [redo, remember] = useState([]);
    const [panning, setPanning] = useState(false);
    const resources = useRef(null);
    const [pending, queue] = useState([]);
    const [busy, wait] = useState(false);
    const [error, report] = useState(""),
        [cursors, move] = useState({});
    const [refresh, reload] = useState(0);
    const [img, slide] = useState(null);
    useEffect(() => {
        let live = true;
        loadSlide(call, page)
            .then((image) => {
                if (live) slide(image);
            })
            .catch((e) => {
                if (live) report(e.message);
            });
        return () => {
            live = false;
        };
    }, [call, page, versions.slides, socket]);
    const mine = items.findLast((i) => i.user === user && !i.data.locked);
    const pageCount = info.boardPages ?? 12;
    const [draft, edit] = useState(null);
    const input = useRef(null);
    const [selected, select] = useState(null);
    const [carry, hold] = useState(null);
    function cancelPlacement() {
        hold(null);
        select(null);
        show(null);
        report("");
    }
    function place(e) {
        const p = point(e);
        if (carry) {
            const data = transform(carry, p);
            const row = carry.row;
            cancelPlacement();
            if (
                data.points.some(
                    ([x, y], i) => x !== row.data.points[i][0] || y !== row.data.points[i][1],
                )
            )
                update(row, data);
            return;
        }
        const ordered = [...items].sort((a, b) => (a.data.layer || 0) - (b.data.layer || 0));
        const row = pick(ordered, p, draw);
        if (!row) {
            report("Click a mark or the outline of a shape to move it.");
            return;
        }
        if (row.data.locked) {
            report("Unlock this object with Select first.");
            return;
        }
        if (!info.manager && row.user !== user) {
            report("Only the author or a teacher can move this object.");
            return;
        }
        if (follow) setFollow(false);
        track("");
        report("");
        select(row._id);
        hold({ row, start: p });
    }
    const [preview, show] = useState(null);
    const drag = useRef(null);
    const [history, record] = useState([]);
    const [future, forward] = useState([]);
    const active = type === "select" && !draft ? items.find((i) => i._id === selected) : null;
    const frame = active ? bounds(preview || active.data) : null;
    const scale = draft?.row?.data.scale || 1;
    const [extra, setExtra] = useState([]);
    const [others, multi] = useState([]),
        [snap, grid] = useState(false),
        [typingStyle, style] = useState({}),
        [overlay, cover] = useState("");
    const inkTime = useRef(0),
        space = useRef(false),
        pan = useRef(null),
        root = useRef(null);
    const group = active
        ? [active, ...items.filter((r) => others.includes(r._id) && r !== active)]
        : [];
    const visiblePeers = peers.filter((p) => p.page === page);
    function changeTool(value) {
        setPanning(false);
        cancelPlacement();
        multi([]);
        choose(value);
    }
    async function batch(rows, fn) {
        wait(true);
        try {
            for (const r of rows) {
                if ((await fn(r)) === false) break;
            }
        } catch (e) {
            report(e.message);
        } finally {
            wait(false);
            reload((n) => n + 1);
        }
    }
    function command(action) {
        if (blocked || !info.canWrite) return;
        if (action === "copy" || action === "duplicate") {
            if (!group.length) return;
            clipboard.current = group.map((r) => r.data);
            if (action === "copy") {
                report("Copied " + group.length);
                return;
            }
        }
        if (action === "paste" || action === "duplicate")
            return batch(clipboard.current, (d) =>
                add({
                    ...d,
                    page,
                    locked: false,
                    points: d.points.map(([x, y]) => [
                        Math.min(1200, x + 20),
                        Math.min(720, y + 20),
                    ]),
                }),
            );
        if (action === "delete") {
            const unlocked = group.filter((r) => !r.data.locked);
            if (!unlocked.length) return;
            return batch(unlocked, async (r) => {
                await call("/board/" + r._id, undefined, "delete");
                list((old) => old.filter((i) => i._id !== r._id));
                record([]);
                forward([]);
                remember([]);
            });
        }
        if (active) {
            const layer =
                action === "front"
                    ? Math.max(...items.map((r) => r.data.layer || 0)) + 1
                    : Math.min(...items.map((r) => r.data.layer || 0)) - 1;
            return batch(group, (r) =>
                update(r, {
                    ...r.data,
                    ...(action === "lock" ? { locked: !r.data.locked } : { layer }),
                }),
            );
        }
    }
    useEffect(() => {
        const el = root.current;
        function key(e) {
            if (e.key === "Escape" && draft && !e.isComposing) {
                e.preventDefault();
                if (!busy) {
                    edit(null);
                    report("");
                }
                return;
            }
            if (e.key === "Escape" && presenting) {
                e.preventDefault();
                setPresenting(false);
                return;
            }
            if (e.key === "Escape" && resources.current?.open) {
                e.preventDefault();
                resources.current.open = false;
                return;
            }
            if (presenting && ["ArrowRight", "ArrowLeft"].includes(e.key) && !blocked) {
                e.preventDefault();
                go(Math.min(pageCount, Math.max(1, page + (e.key === "ArrowRight" ? 1 : -1))));
                return;
            }
            if (e.target.closest("textarea,input,select,[contenteditable=true]") || draft) return;
            const k = e.key.toLowerCase(),
                mod = e.ctrlKey || e.metaKey;
            if (carry && e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                cancelPlacement();
                return;
            }
            if (presenting) return;
            if (e.code === "Space") {
                space.current = true;
                e.preventDefault();
                return;
            }
            if (blocked || !info.canWrite) return;
            if (mod && ["z", "y"].includes(k)) {
                e.preventDefault();
                el.querySelector(
                    '[aria-label="' + (k === "y" || e.shiftKey ? "Redo" : "Undo") + '"]',
                ).click();
                return;
            }
            if (mod && ["d", "c"].includes(k) && active) {
                e.preventDefault();
                command(k === "d" ? "duplicate" : "copy");
                return;
            }
            if (mod) return;
            if (k === "delete" && active) {
                e.preventDefault();
                command("delete");
                return;
            }
            const next = { m: "move", p: "draw", t: "keyboard", e: "erase", v: "select" }[k];
            if (next) {
                e.preventDefault();
                changeTool(next);
            }
        }
        function paste(e) {
            if (
                !draft &&
                !e.target.closest("textarea,input,select") &&
                !e.clipboardData.files.length &&
                clipboard.current.length
            ) {
                e.preventDefault();
                command("paste");
            }
        }
        function reset() {
            space.current = false;
            pan.current = null;
        }
        function wheel(e) {
            if (!e.ctrlKey) return;
            e.preventDefault();
            setZoom((z) => Math.min(3, Math.max(1, z + (e.deltaY > 0 ? -0.25 : 0.25))));
        }
        window.addEventListener("keydown", key);
        window.addEventListener("keyup", reset);
        window.addEventListener("blur", reset);
        window.addEventListener("paste", paste);
        el.addEventListener("wheel", wheel, { passive: false });
        return () => {
            window.removeEventListener("keydown", key);
            window.removeEventListener("keyup", reset);
            window.removeEventListener("blur", reset);
            window.removeEventListener("paste", paste);
            el.removeEventListener("wheel", wheel);
        };
    });
    const selectedText = active?.data.type === "text" ? active.data : null;
    const textControls = !!draft || !!selectedText || type === "text" || type === "keyboard";
    const format = selectedText?.style || typingStyle;
    const textSize = format.size || 16 + (selectedText?.width ?? width) * 2;
    function applyStyle(next) {
        if (selectedText) {
            if (busy || selectedText.locked || !info.canWrite) return;
            const data = { ...selectedText, style: next };
            const b = bounds(data);
            if (b.w > 1200 || b.h > 720) {
                report("Text is too large for this page. Reduce the size or add a line break.");
                return;
            }
            const p = [Math.min(b.x, 1200 - b.w), Math.min(b.y, 720 - b.h)];
            update(active, { ...data, points: [p, p] });
        } else {
            style(next);
            if (draft) requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
        }
    }
    const fontSize = textSize * scale,
        lineHeight = fontSize + 4 * scale;
    const editingId = draft?.row?._id;
    useEffect(() => {
        const el = input.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = el.scrollHeight + 4 + "px";
    }, [fontSize, zoom, format, draft]);
    const box = draft && {
        x: Math.min(draft.anchor[0], 980),
        y: Math.min(draft.anchor[1], 720 - lineHeight - 8),
    };
    function beginText(row) {
        if (!row || row.data.locked || row.data.type !== "text" || !info.canWrite || busy) return;
        if (follow) setFollow(false);
        size(row.data.width || 3);
        paint(row.data.color);
        style(row.data.style || {});
        edit({ row, anchor: row.data.points[0], value: row.data.label });
    }
    async function update(row, data, mode = "edit") {
        wait(true);
        try {
            const changed = await call("/board/" + row._id, { ...data, version: row.__v }, "patch");
            list((old) => old.map((i) => (i._id === changed._id ? changed : i)));
            const entry = { row: changed, data: row.data };
            const advance = (old) =>
                old
                    .slice(0, -1)
                    .map((e) => (e.row._id === changed._id ? { ...e, row: changed } : e));
            if (mode === "undo") {
                record(advance);
                forward((old) => [...old, entry]);
            } else {
                record((old) => [...old.slice(-49), entry]);
                forward(mode === "redo" ? advance : []);
            }
            remember([]);
            report("");
            return true;
        } catch (e) {
            report(e.message);
            record([]);
            forward([]);
            return false;
        } finally {
            wait(false);
            show(null);
            reload((n) => n + 1);
        }
    }
    function startMove(e, row, resize = false) {
        e.preventDefault();
        if (!row || busy || draft || !info.canWrite || drag.current) return;
        if (!info.manager && row.user !== user) {
            report("Only the author or a teacher can change this object.");
            select(null);
            return;
        }
        report("");
        if (e.shiftKey && active && row !== active) {
            multi((old) =>
                old.includes(row._id) ? old.filter((i) => i !== row._id) : [...old, row._id],
            );
            return;
        }
        if (!group.includes(row)) multi([]);
        select(row._id);
        if (row.data.locked) return;
        if (follow) setFollow(false);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {
            row,
            group: group.includes(row) ? group.filter((r) => r !== row && !r.data.locked) : [],
            resize,
            start: point(e),
            id: e.pointerId,
        };
    }
    function moving(e) {
        const action = drag.current;
        if (action?.id !== e.pointerId) return;
        const p = point(e);
        if (Math.hypot(p[0] - action.start[0], p[1] - action.start[1]) < 2) return;
        if (action.resize === "rotate") {
            const b = bounds(action.row.data);
            action.next = {
                ...action.row.data,
                angle: Math.round(
                    (Math.atan2(p[1] - b.y - b.h / 2, p[0] - b.x - b.w / 2) * 180) / Math.PI + 90,
                ),
            };
        } else {
            if (snap && !action.resize) {
                const b = bounds(action.row.data);
                for (const [i, n] of [b.x, b.y].entries())
                    p[i] = action.start[i] + Math.round((n + p[i] - action.start[i]) / 32) * 32 - n;
            }
            action.next = transform(action, p);
            if (!action.resize)
                action.extra = action.group.map((row) => ({
                    row,
                    data: transform({ ...action, row }, p),
                }));
        }
        setExtra(action.extra || []);
        show(action.next);
    }
    function finishMove(e) {
        const action = drag.current;
        if (action?.id !== e.pointerId) return;
        if (action.resize) moving(e);
        drag.current = null;
        if (action.next)
            batch(
                [{ row: action.row, data: action.next }, ...(action.extra || [])],
                ({ row, data }) => update(row, data),
            ).finally(() => setExtra([]));
    }
    function cancelMove() {
        setExtra([]);
        drag.current = null;
        show(null);
    }
    async function commit() {
        if (!draft || busy || !info.canWrite) return;
        let value = input.current.value.replaceAll("\t", "    ");
        if (!value.trim()) {
            edit(null);
            return;
        }
        const metrics = document.createElement("canvas").getContext("2d");
        metrics.font =
            (format.italic ? "italic " : "") +
            (format.bold ? "bold " : "") +
            fontSize +
            "px " +
            (format.font || "system-ui");
        const limit = Math.max(200, 1200 - draft.anchor[0]) - (format.bullets ? fontSize : 0);
        value = value
            .split("\n")
            .flatMap((line) => {
                const lines = [];
                let text = "";
                for (const char of line) {
                    if (text && metrics.measureText(text + char).width > limit) {
                        lines.push(text);
                        text = "";
                    }
                    text += char;
                }
                return [...lines, text];
            })
            .join("\n");
        const data = {
            ...draft.row?.data,
            style: format,
            type: "text",
            points: [draft.anchor, draft.anchor],
            page,
            width,
            color,
            label: value,
            scale,
        };
        const b = bounds(data);
        if (b.w > 1200 || b.h > 720) {
            report("Text exceeds the page. Add line breaks or reduce the size.");
            input.current.focus();
            return;
        }
        const p = [Math.min(b.x, 1200 - b.w), Math.min(b.y, 720 - b.h)];
        data.points = [p, p];
        wait(true);
        const saved = draft.row ? await update(draft.row, data) : await add(data);
        wait(false);
        if (saved) edit(null);
    }
    const textTool = type === "note" || type === "text";
    useEffect(() => {
        let live = true;
        call("/board")
            .then((rows) => {
                if (live) list(rows.filter((r) => (r.data.page ?? 1) === page));
            })
            .catch((e) => {
                if (live) report(e.message);
            });
        return () => {
            live = false;
        };
    }, [call, versions.board, refresh, page, socket]);
    useEffect(() => {
        function cursor(p) {
            if (p.roomId === room && p.id !== socket.id && (p.page ?? 1) === page)
                move((old) => ({
                    ...old,
                    [p.id]: {
                        ...p,
                        at: Date.now(),
                        trail: [...(old[p.id]?.trail || []).slice(-5), [p.x, p.y]],
                        color:
                            "hsl(" +
                            ([...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 360) +
                            " 65% 47%)",
                    },
                }));
        }
        socket?.on("board:cursor", cursor);
        const timer = setInterval(
            () =>
                move((old) => {
                    const now = Date.now();
                    const entries = Object.entries(old);
                    const live = entries.filter(([, p]) => now - p.at < 2500);
                    return live.length === entries.length ? old : Object.fromEntries(live);
                }),
            1000,
        );
        return () => {
            socket?.off("board:cursor", cursor);
            clearInterval(timer);
        };
    }, [socket, room, page]);

    const redraw = useRef(null);
    const clearInk = useRef(null);
    useEffect(() => () => clearTimeout(clearInk.current), [page, room, socket]);
    useEffect(() => {
        const overlays = new Map(extra.map(e => [e.row._id, e]));
        const visible = items
            .filter((i) => i._id !== editingId)
            .map((i) => (preview && i._id === selected ? { ...i, data: preview } : i));
        render(
            canvas.current,
            [...visible.map((i) => overlays.get(i._id) || i), ...pending],
            stroke.current,
            paper,
            img,
        );
        return () => {
            cancelAnimationFrame(redraw.current);
            redraw.current = null;
        };
    }, [items, paper, pending, img, editingId, preview, selected, extra]);
    function point(e) {
        const rect = canvas.current.getBoundingClientRect();
        return [
            Math.min(1200, Math.max(0, Math.round(((e.clientX - rect.left) * 1200) / rect.width))),
            Math.min(720, Math.max(0, Math.round(((e.clientY - rect.top) * 720) / rect.height))),
        ];
    }

    async function add(data, repeat = false) {
        record([]);
        forward([]);
        queue((old) => [...old, { data }]);
        try {
            const row = await call("/board", data);
            list((old) => (old.some((r) => r._id === row._id) ? old : [...old, row]));
            remember((old) => (repeat ? old.slice(0, -1) : []));
            report("");
            return true;
        } catch (e) {
            report(e.message);
        } finally {
            queue((old) => old.filter((r) => r.data !== data));
            reload((n) => n + 1);
        }
    }
    async function remove(clear) {
        if (clear && !confirm("Clear annotations on page " + page + " for everyone?")) return;
        wait(true);
        try {
            await call("/board/" + (clear ? "all?page=" + page : mine._id), undefined, "delete");
            record([]);
            forward([]);
            remember((old) => (clear ? [] : [...old, mine.data]));
            list((old) => (clear ? [] : old.filter((r) => r._id !== mine._id)));
            report("");
            reload((n) => n + 1);
        } catch (e) {
            report(e.message);
        } finally {
            wait(false);
        }
    }
    function pointer(e) {
        const p = point(e);
        if (type === "laser") {
            const dot = laser.current;
            dot.style.left = p[0] / 12 + "%";
            dot.style.top = p[1] / 7.2 + "%";
            dot.hidden = false;
        }
        if (socket?.connected && Date.now() - last.current > 125) {
            socket.volatile.emit("board:cursor", {
                roomId: room,
                page,
                x: p[0],
                y: p[1],
                laser: type === "laser",
            });
            last.current = Date.now();
        }
        if (!stroke.current || !canvas.current.hasPointerCapture(e.pointerId)) return;
        const pts = stroke.current.points;
        if (
            socket?.connected &&
            Date.now() - inkTime.current > 100 &&
            ["draw", "highlight"].includes(type)
        ) {
            inkTime.current = Date.now();
            socket.volatile.emit("board:live", {
                roomId: room,
                page,
                ink: { type, width, color, points: [...pts.slice(-159), p] },
            });
        }
        if (["draw", "highlight", "erase"].includes(stroke.current.type)) {
            if (pts.length >= 1000) stroke.current.points = pts.filter((_, i) => i % 2 === 0);
            stroke.current.points.push(p);
        } else pts[1] = p;
        if (redraw.current === null) {
            redraw.current = requestAnimationFrame(() => {
                redraw.current = null;
                if (canvas.current && stroke.current)
                    render(canvas.current, [...items, ...pending], stroke.current, paper, img);
            });
        }
    }
    const blocked = busy || pending.length > 0 || !!draft || !!carry;
    return (
        <div
            className={
                "lecture" +
                (presenting ? " presenting" : "") +
                (liveOpen ? " with-live" : "") +
                (panning ? " panning" : "")
            }
            ref={root}
            onPointerDownCapture={(e) => {
                if (resources.current && !resources.current.contains(e.target))
                    resources.current.open = false;
            }}
        >
            <div className="board-bar board-head">
                <div className="board-brand">
                    <Presentation size={19} /> <strong>Board</strong>
                </div>
                <div className="board-history">
                    <Action
                        icon={Undo2}
                        title="Undo"
                        disabled={!info.canWrite || (!mine && !history.length) || blocked}
                        onClick={() =>
                            history.length
                                ? update(history.at(-1).row, history.at(-1).data, "undo")
                                : remove(false)
                        }
                    />
                    <Action
                        icon={Redo2}
                        title="Redo"
                        disabled={!info.canWrite || (!redo.length && !future.length) || blocked}
                        onClick={() =>
                            future.length
                                ? update(future.at(-1).row, future.at(-1).data, "redo")
                                : add(redo.at(-1), true)
                        }
                    />
                </div>
                <div className="board-presence">
                    {visiblePeers.some((p) => p.ink) && (
                        <span>{visiblePeers.find((p) => p.ink).name} is writing…</span>
                    )}
                </div>
                {draft && (
                    <>
                        <button
                            aria-label="Save text"
                            disabled={busy || !info.canWrite}
                            onClick={commit}
                        >
                            Save text
                        </button>
                        <button
                            disabled={busy}
                            onClick={() => {
                                edit(null);
                                report("");
                            }}
                        >
                            Cancel
                        </button>
                    </>
                )}
                <div className="board-access">
                    {!draft && (
                        <Teaching {...{ studio, members, page, follow, setFollow, report }} />
                    )}
                </div>
                <Extras
                    {...{
                        studio,
                        show: liveOpen,
                        set: setLiveOpen,
                        page,
                        go,
                        report,
                        peers,
                        target,
                        follow: (id) => {
                            setFollow(false);
                            track(id);
                        },
                        overlay,
                        cover,
                        render,
                        paper,
                        blocked,
                    }}
                />
                <details
                    ref={resources}
                    className="board-resources"
                    onClick={(e) => {
                        if (e.target.closest("button")) resources.current.open = false;
                    }}
                >
                    <summary title="Files and exports">
                        <FolderOpen size={16} />
                        <span>Files</span>
                    </summary>
                    <div className="resource-menu">
                        <Material
                            {...{
                                call,
                                page,
                                editor,
                                manager: info.manager,
                                report,
                                render,
                                paper,
                                img,
                                blocked,
                                wait,
                            }}
                        />
                        <Action
                            icon={Download}
                            title="Export PNG"
                            onClick={() => {
                                const a = document.createElement("a");
                                a.download = "lecture-" + page + ".png";
                                a.href = canvas.current.toDataURL();
                                a.click();
                            }}
                        />{" "}
                        {info.manager && (
                            <Action
                                icon={Trash2}
                                title="Clear page"
                                disabled={blocked}
                                onClick={() => remove(true)}
                            />
                        )}
                    </div>
                </details>
                <button
                    className="present-toggle"
                    disabled={blocked}
                    aria-label="Presentation mode"
                    title="Presentation mode"
                    onClick={() => {
                        setLiveOpen(false);
                        setPanning(false);
                        setPresenting(true);
                    }}
                >
                    <MonitorPlay size={16} />
                    <span>Present</span>
                </button>
                <div className="screen-toggle">
                    {document.fullscreenEnabled && (
                        <Action
                            icon={Maximize}
                            title="Toggle fullscreen"
                            onClick={async () => {
                                try {
                                    if (document.fullscreenElement) await document.exitFullscreen();
                                    else
                                        await canvas.current.closest("section").requestFullscreen();
                                } catch {
                                    report("Fullscreen unavailable in this browser.");
                                }
                            }}
                        />
                    )}
                </div>
                <Action title="Close" icon={X} onClick={close} />
            </div>

            {presenting && (
                <button className="end-presentation" onClick={() => setPresenting(false)}>
                    Exit presentation
                </button>
            )}
            <Palette>
                {tools.map(([value, title, icon]) => (
                    <Action
                        key={value}
                        title={title}
                        icon={icon}
                        aria-pressed={type === value}
                        disabled={!!draft || (!info.canWrite && value !== "laser")}
                        onClick={() => {
                            changeTool(value);
                        }}
                    />
                ))}
            </Palette>
            <div className="board-bar board-options">
                <span className="board-status">
                    {!info.canWrite
                        ? "View only"
                        : pending.length
                          ? "Saving…"
                          : tools.find((t) => t[0] === type)[1]}
                </span>
                {type === "select" && !draft && (
                    <>
                        <button aria-pressed={snap} onClick={() => grid(!snap)}>
                            Snap
                        </button>
                        {active && (
                            <>
                                {["copy", "duplicate", "delete", "front", "back", "lock"].map(
                                    (k) => (
                                        <button
                                            key={k}
                                            disabled={
                                                busy ||
                                                (active.data.locked && k !== "lock" && k !== "copy")
                                            }
                                            onClick={() => command(k)}
                                        >
                                            {k === "lock" && active.data.locked
                                                ? "Unlock"
                                                : k[0].toUpperCase() + k.slice(1)}
                                        </button>
                                    ),
                                )}
                            </>
                        )}
                        {<button onClick={() => command("paste")}>Paste</button>}
                    </>
                )}
                {textControls && (
                    <fieldset
                        className="type-controls"
                        disabled={busy || !info.canWrite || selectedText?.locked}
                    >
                        {["bold", "italic", "underline", "strike", "bullets"].map((key, i) => (
                            <button
                                key={key}
                                aria-label={key}
                                title={key}
                                aria-pressed={!!format[key]}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => applyStyle({ ...format, [key]: !format[key] })}
                            >
                                {["B", "I", "U", "S", "• List"][i]}
                            </button>
                        ))}
                        <select
                            aria-label="Font"
                            value={format.font || "system-ui"}
                            onChange={(e) => applyStyle({ ...format, font: e.target.value })}
                        >
                            {["system-ui", "serif", "monospace", "cursive"].map((f) => (
                                <option key={f}>{f}</option>
                            ))}
                        </select>
                        <button
                            aria-label="Decrease font size"
                            title="Decrease font size"
                            disabled={textSize <= 10}
                            onClick={() =>
                                applyStyle({
                                    ...format,
                                    size: textSize - 2 < 10 ? 10 : textSize - 2,
                                })
                            }
                        >
                            A−
                        </button>
                        <select
                            aria-label="Font size"
                            value={textSize}
                            onChange={(e) => applyStyle({ ...format, size: +e.target.value })}
                        >
                            {[...new Set([textSize, 14, 18, 22, 28, 36, 48, 64, 80])]
                                .sort((a, b) => a - b)
                                .map((f) => (
                                    <option key={f}>{f}</option>
                                ))}
                        </select>
                        <button
                            aria-label="Increase font size"
                            title="Increase font size"
                            disabled={textSize >= 96}
                            onClick={() =>
                                applyStyle({ ...format, size: Math.min(96, textSize + 2) })
                            }
                        >
                            A+
                        </button>
                        <select
                            aria-label="Alignment"
                            value={format.align || "left"}
                            onChange={(e) => applyStyle({ ...format, align: e.target.value })}
                        >
                            {["left", "center", "right"].map((f) => (
                                <option key={f}>{f}</option>
                            ))}
                        </select>
                        <select
                            hidden={!draft}
                            disabled={!draft}
                            aria-label="Math symbols"
                            value=""
                            onChange={(e) => {
                                const el = input.current;
                                el.setRangeText(
                                    e.target.value,
                                    el.selectionStart,
                                    el.selectionEnd,
                                    "end",
                                );
                                el.focus();
                            }}
                        >
                            <option value="">Math</option>
                            {[
                                "π",
                                "θ",
                                "±",
                                "×",
                                "÷",
                                "≠",
                                "≈",
                                "≤",
                                "≥",
                                "√",
                                "∑",
                                "∫",
                                "∞",
                                "²",
                                "³",
                                "a² + b² = c²",
                                "x = (−b ± √(b²−4ac)) / 2a",
                            ].map((c) => (
                                <option key={c}>{c}</option>
                            ))}
                        </select>
                    </fieldset>
                )}
                <span className="divider" />
                {palette.map((c) => (
                    <button
                        key={c}
                        aria-label={"Ink " + c}
                        aria-pressed={color === c}
                        className="ink"
                        style={{ background: c }}
                        onClick={() => paint(c)}
                    />
                ))}
                <input
                    type="color"
                    aria-label="Custom ink"
                    value={color}
                    onChange={(e) => paint(e.target.value)}
                />
                {!textControls && (
                    <>
                        <input
                            type="range"
                            min="1"
                            max="16"
                            aria-label="Stroke width"
                            value={width}
                            onChange={(e) => size(Number(e.target.value))}
                        />
                        <span>{width}px</span>
                    </>
                )}
                {type === "select" && !draft && (
                    <>
                        <span>
                            {active
                                ? "Drag to move · Corner to resize"
                                : "Select text or a drawing"}
                        </span>
                        {active?.data.type === "text" && (
                            <button onClick={() => beginText(active)}>Edit text</button>
                        )}
                    </>
                )}
                {type === "move" && (
                    <>
                        <span role="status">
                            {carry
                                ? "Click to place · Esc cancels"
                                : "Click an object, then its destination"}
                        </span>
                        <button disabled={!carry} onClick={cancelPlacement}>
                            Cancel move
                        </button>
                    </>
                )}
                {type === "keyboard" && (
                    <span>
                        {draft
                            ? "Enter saves · Shift+Enter adds a line"
                            : "Click the board to type"}
                    </span>
                )}

                {textTool && (
                    <input
                        type="text"
                        aria-label="Board text"
                        placeholder="Type, then tap the board"
                        maxLength={110}
                        value={label}
                        onChange={(e) => write(e.target.value)}
                    />
                )}
            </div>
            <div
                className="board-view"
                onPointerDownCapture={(e) => {
                    if (presenting || (!space.current && !panning)) return;
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pan.current = [
                        e.clientX,
                        e.clientY,
                        e.currentTarget.scrollLeft,
                        e.currentTarget.scrollTop,
                    ];
                }}
                onPointerMove={(e) => {
                    const el = e.currentTarget;
                    if (pan.current) {
                        const [x, y, l, t] = pan.current;
                        el.scrollTo(l + x - e.clientX, t + y - e.clientY);
                    }
                    if (overlay === "Spotlight") {
                        const [x, y] = point(e);
                        el.style.setProperty("--spot", x / 12 + "% " + y / 7.2 + "%");
                    }
                }}
                onLostPointerCapture={() => {
                    pan.current = null;
                }}
            >
                <div className="sheet" style={{ "--zoom": presenting ? 1 : zoom }}>
                    <canvas
                        width={1200}
                        height={720}
                        aria-label="Team whiteboard"
                        style={{
                            cursor:
                                type === "keyboard"
                                    ? "text"
                                    : type === "move"
                                      ? carry
                                          ? "grabbing"
                                          : "grab"
                                      : type === "select"
                                        ? "default"
                                        : "crosshair",
                        }}
                        ref={canvas}
                        onPointerDown={(e) => {
                            if (
                                e.button !== 0 ||
                                stroke.current ||
                                busy ||
                                (presenting && type !== "laser")
                            )
                                return;
                            if (type === "laser") {
                                pointer(e);
                                return;
                            }
                            if (!info.canWrite) return;
                            if (type === "move") {
                                if (e.isPrimary) place(e);
                                return;
                            }
                            if (type === "select") {
                                if (draft) {
                                    input.current?.focus();
                                    return;
                                }
                                const row = pick(
                                    [...items].sort(
                                        (a, b) => (a.data.layer || 0) - (b.data.layer || 0),
                                    ),
                                    point(e),
                                    draw,
                                );
                                if (!row) {
                                    select(null);
                                    report("");
                                    return;
                                }
                                startMove(e, row);
                                return;
                            }
                            if (type === "keyboard") {
                                if (draft) {
                                    input.current?.focus();
                                    return;
                                }
                                if (follow) setFollow(false);
                                e.preventDefault();
                                edit({ anchor: point(e), value: "" });
                                report("");
                                return;
                            }
                            if (textTool && !label.trim()) {
                                report("Enter text in the toolbar first.");
                                return;
                            }
                            e.currentTarget.setPointerCapture(e.pointerId);
                            const p = point(e);
                            clearTimeout(clearInk.current);
                            stroke.current = {
                                page,
                                width,
                                type,
                                color,
                                label: textTool ? label : "",
                                style: type === "text" ? format : {},
                                points: [p, p],
                            };
                            pointer(e);
                        }}
                        onPointerMove={(e) => {
                            if (drag.current) moving(e);
                            else {
                                if (carry && e.isPrimary) show(transform(carry, point(e)));
                                pointer(e);
                            }
                        }}
                        onDoubleClick={() => beginText(active)}
                        onPointerLeave={() => {
                            laser.current.hidden = true;
                        }}
                        onPointerCancel={() => {
                            cancelMove();
                            stroke.current = null;
                            render(canvas.current, [...items, ...pending], null, paper, img);
                        }}
                        onPointerUp={(e) => {
                            if (drag.current) {
                                finishMove(e);
                                return;
                            }
                            if (!stroke.current || !e.currentTarget.hasPointerCapture(e.pointerId))
                                return;
                            pointer(e);
                            const item = stroke.current;
                            stroke.current = null;
                            if (["draw", "highlight"].includes(item.type))
                                clearInk.current = setTimeout(() => {
                                    if (!stroke.current && socket?.connected)
                                        socket.volatile.emit("board:live", { roomId: room, page });
                                }, 110);
                            add(item);
                        }}
                    />
                    <Live peers={peers} page={page} />
                    {active &&
                        group.slice(1).map((r) => {
                            const b = bounds(extra.find((e) => e.row === r)?.data || r.data);
                            return (
                                <div
                                    className="board-selection"
                                    key={r._id}
                                    style={{
                                        pointerEvents: "none",
                                        left: b.x / 12 + "%",
                                        top: b.y / 7.2 + "%",
                                        width: b.w / 12 + "%",
                                        height: b.h / 7.2 + "%",
                                    }}
                                />
                            );
                        })}
                    {snap && frame && (
                        <div
                            className="alignment"
                            style={{ left: frame.x / 12 + "%", top: frame.y / 7.2 + "%" }}
                        />
                    )}
                    {overlay === "Spotlight" && <div className="spotlight" />}
                    {overlay === "Curtain" && (
                        <div
                            className="curtain"
                            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                            onPointerMove={(e) => {
                                if (e.currentTarget.hasPointerCapture(e.pointerId))
                                    e.currentTarget.style.height =
                                        Math.max(5, point(e)[1] / 7.2) + "%";
                            }}
                        >
                            Drag to reveal
                        </div>
                    )}
                    {carry && <MoveOutline data={preview || carry.row.data} />}
                    {frame && (
                        <div
                            className="board-selection"
                            onDragStart={(event) => event.preventDefault()}
                            aria-label="Selected object"
                            style={{
                                transform:
                                    "rotate(" + ((preview || active.data).angle || 0) + "deg)",
                                left: frame.x / 12 + "%",
                                top: frame.y / 7.2 + "%",
                                width: Math.max(10, frame.w) / 12 + "%",
                                height: Math.max(10, frame.h) / 7.2 + "%",
                            }}
                            onDoubleClick={() => beginText(active)}
                            onPointerDown={(e) =>
                                startMove(
                                    e,
                                    active,
                                    e.target.classList.contains("spin")
                                        ? "rotate"
                                        : e.target !== e.currentTarget,
                                )
                            }
                            onPointerMove={moving}
                            onPointerUp={finishMove}
                            onPointerCancel={cancelMove}
                        >
                            <button
                                className="spin"
                                aria-label="Rotate object"
                                title="Drag to rotate"
                            >
                                ↻
                            </button>
                            <button
                                aria-label="Resize object"
                                title="Drag to resize"
                                className="resize-object"
                            />
                        </div>
                    )}
                    {draft && (
                        <textarea
                            className="board-typing"
                            aria-label="Type on board"
                            ref={input}
                            autoFocus
                            readOnly={busy || !info.canWrite}
                            spellCheck={false}
                            wrap="soft"
                            maxLength={500}
                            style={{
                                left: box.x / 12 + "%",
                                top: box.y / 7.2 + "%",
                                width: (1200 - box.x) / 12 + "%",
                                height:
                                    Math.min(
                                        720 - box.y,
                                        Math.max(2, draft.value.split("\n").length) * lineHeight +
                                            8,
                                    ) /
                                        7.2 +
                                    "%",
                                maxHeight: (720 - box.y) / 7.2 + "%",
                                color,
                                caretColor: color,
                                fontFamily: format.font || "system-ui",
                                fontWeight: format.bold ? 700 : 400,
                                fontStyle: format.italic ? "italic" : "normal",
                                textAlign: format.align || "left",
                                textDecoration: [
                                    format.underline ? "underline" : "",
                                    format.strike ? "line-through" : "",
                                ].join(" "),
                                whiteSpace: "pre-wrap",
                                overflowWrap: "anywhere",
                                fontSize: fontSize / 12 + "cqw",
                                lineHeight: lineHeight / 12 + "cqw",
                            }}
                            defaultValue={draft.value}
                            onInput={(e) => {
                                const el = e.currentTarget;
                                el.style.height = "auto";
                                el.style.height = el.scrollHeight + 3 + "px";
                            }}
                            onKeyDown={(e) => {
                                if (e.nativeEvent.isComposing) return;
                                const shortcut = { b: "bold", i: "italic", u: "underline" }[
                                    e.key.toLowerCase()
                                ];
                                if ((e.ctrlKey || e.metaKey) && shortcut) {
                                    e.preventDefault();
                                    applyStyle({ ...format, [shortcut]: !format[shortcut] });
                                    return;
                                }
                                if (e.key === "Escape") {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (!busy) {
                                        edit(null);
                                        report("");
                                    }
                                }
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    commit();
                                }
                            }}
                        />
                    )}
                    <span ref={laser} hidden className="laser" />
                    {Object.values(cursors).map((p) => (
                        <span
                            key={p.id}
                            className={p.laser ? "laser" : "board-pointer"}
                            style={{
                                background: p.laser ? undefined : p.color,
                                boxShadow: p.trail
                                    .map(
                                        ([x, y]) =>
                                            (x - p.x) / 12 +
                                            "cqw " +
                                            (y - p.y) / 12 +
                                            "cqw 3px -9px " +
                                            p.color,
                                    )
                                    .join(","),
                                left: p.x / 12 + "%",
                                top: p.y / 7.2 + "%",
                            }}
                        >
                            {p.laser ? null : "↖ " + p.name}
                        </span>
                    ))}
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <div className="board-bar board-navigation">
                <div className="board-pages">
                    <Action
                        title="Previous page"
                        icon={ChevronLeft}
                        disabled={page === 1 || blocked}
                        onClick={() => go(page - 1)}
                    />
                    <select
                        aria-label="Go to page"
                        value={page}
                        disabled={blocked}
                        onChange={(e) => go(Number(e.target.value))}
                    >
                        {Array.from({ length: pageCount }, (_, i) => (
                            <option key={i} value={i + 1}>
                                Page {i + 1} / {pageCount}
                            </option>
                        ))}
                    </select>
                    <Action
                        title="Next page"
                        icon={ChevronRight}
                        disabled={page >= pageCount || blocked}
                        onClick={() => go(page + 1)}
                    />
                </div>
                <div className="board-zoom">
                    <Action
                        title="Pan"
                        icon={Hand}
                        aria-pressed={panning}
                        onClick={() => {
                            if (zoom === 1 && !panning) setZoom(1.5);
                            setPanning(!panning);
                        }}
                    />
                    <select
                        aria-label="Zoom"
                        value={zoom}
                        onChange={(e) => {
                            const z = Number(e.target.value);
                            setZoom(z);
                            if (z === 1) setPanning(false);
                        }}
                    >
                        {[1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3].map((z) => (
                            <option key={z} value={z}>
                                {z === 1 ? "Fit" : z * 100 + "%"}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Paper"
                        value={paper}
                        onChange={(e) => background(e.target.value)}
                    >
                        {["Grid", "Ruled", "Dark", "Chalkboard", "White"].map((p) => (
                            <option key={p}>{p}</option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
}
