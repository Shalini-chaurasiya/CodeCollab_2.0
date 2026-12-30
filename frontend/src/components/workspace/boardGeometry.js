const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const measure = document.createElement("canvas").getContext("2d");
export function bounds({ points, type, label, width = 3, scale = 1, style = {} }) {
    const [x, y] = points[0];
    if (type === "text") {
        const size = style.size || 16 + width * 2;
        measure.font =
            (style.italic ? "italic " : "") +
            (style.bold ? "bold " : "") +
            size +
            "px " +
            (style.font || "system-ui");
        const lines = label.split("\n");
        return {
            x,
            y,
            w:
                Math.max(
                    10,
                    ...lines.map((l) => measure.measureText((style.bullets ? "• " : "") + l).width),
                ) * scale,
            h: lines.length * (size + 4) * scale,
        };
    }
    if (type === "note") return { x, y, w: 210 * scale, h: 110 * scale };
    const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
    const left = Math.min(...xs),
        top = Math.min(...ys);
    if (type === "compass") {
        const [a, b] = points.at(-1),
            r = Math.hypot(a - x, b - y);
        return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
    }
    return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}
export function pick(rows, [x, y], draw) {
    for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i],
            d = row.data;
        if (d.type === "erase") continue;
        const b = bounds(d);
        if (d.angle) {
            const a = (-d.angle * Math.PI) / 180,
                dx = x - b.x - b.w / 2,
                dy = y - b.y - b.h / 2;
            if (
                Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= b.w / 2 + 6 &&
                Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= b.h / 2 + 6
            )
                return row;
            continue;
        }
        if (
            !["ruler", "angle", "arrow"].includes(d.type) &&
            (x < b.x - 12 || x > b.x + b.w + 12 || y < b.y - 12 || y > b.y + b.h + 12)
        )
            continue;
        if (["text", "note"].includes(d.type)) return row;
        const ctx = hit;
        ctx.clearRect(0, 0, 17, 17);
        ctx.save();
        ctx.translate(8 - x, 8 - y);
        draw(ctx, d);
        ctx.restore();
        if (ctx.getImageData(0, 0, 17, 17).data.some((n, i) => i % 4 === 3 && n)) return row;
    }
}
const surface = document.createElement("canvas");
surface.width = surface.height = 17;
const hit = surface.getContext("2d", { willReadFrequently: true });
export function transform({ row, start, resize }, p) {
    const d = row.data,
        b = bounds(d),
        dx = p[0] - start[0],
        dy = p[1] - start[1];
    if (!resize) {
        const tx = clamp(dx, -b.x, 1200 - b.x - b.w),
            ty = clamp(dy, -b.y, 720 - b.y - b.h);
        return {
            ...d,
            points: d.points.map(([x, y]) => [clamp(x + tx, 0, 1200), clamp(y + ty, 0, 720)]),
        };
    }
    const w = Math.max(1, b.w),
        h = Math.max(1, b.h);
    const angle = ((d.angle || 0) * Math.PI) / 180;
    const horizontal = dx * Math.cos(angle) + dy * Math.sin(angle);
    const vertical = dy * Math.cos(angle) - dx * Math.sin(angle);
    const factor = 1 + (Math.abs(horizontal) >= Math.abs(vertical) ? horizontal / w : vertical / h);
    if (["text", "note"].includes(d.type)) {
        const scale = d.scale || 1;
        return {
            ...d,
            scale: clamp(Math.min(factor, (1200 - b.x) / w, (720 - b.y) / h) * scale, 0.25, 5),
        };
    }
    const uniform = ["compass", "angle", "ruler"].includes(d.type);
    const sx = clamp(uniform ? factor : 1 + horizontal / w, 0.05, (1200 - b.x) / w);
    const sy = clamp(uniform ? factor : 1 + vertical / h, 0.05, (720 - b.y) / h);
    return {
        ...d,
        points: d.points.map(([x, y]) => [
            clamp(b.x + (x - b.x) * sx, 0, 1200),
            clamp(b.y + (y - b.y) * sy, 0, 720),
        ]),
    };
}
