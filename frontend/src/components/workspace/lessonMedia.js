export function instrument(ctx, type, x, y, a, b) {
    const radius = Math.hypot(a - x, b - y),
        angle = Math.atan2(b - y, a - x);
    ctx.translate(x, y);
    ctx.font = "bold 17px system-ui";
    ctx.beginPath();
    if (type === "compass") {
        ctx.arc(0, 0, radius, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.setLineDash([5, 6]);
        ctx.moveTo(0, 0);
        ctx.lineTo(a - x, b - y);
        ctx.fillText("r = " + Math.round(radius) + " px", 6, -8);
    } else if (type === "angle") {
        const r = Math.min(155, Math.max(radius, 60)),
            dir = angle > 0 ? 1 : -1;
        ctx.arc(0, 0, r, 0, dir * Math.PI, dir < 0);
        for (let n = 0; n <= 180; n += 5) {
            const t = ((n * Math.PI) / 180) * dir;
            ctx.moveTo(r * Math.cos(t), r * Math.sin(t));
            ctx.lineTo(
                (r - (n % 30 ? 5 : 14)) * Math.cos(t),
                (r - (n % 30 ? 5 : 14)) * Math.sin(t),
            );
        }
        ctx.moveTo(r, 0);
        ctx.lineTo(0, 0);
        ctx.lineTo(a - x, b - y);
        ctx.moveTo(r * 0.36, 0);
        ctx.arc(0, 0, r * 0.36, 0, angle, dir < 0);
        ctx.fillText(Math.round((Math.abs(angle) * 180) / Math.PI) + "°", 4, -dir * 22);
    } else {
        ctx.rotate(angle);
        ctx.moveTo(0, 0);
        ctx.lineTo(radius, 0);
        for (let i = 0; i <= radius; i += 10) {
            ctx.moveTo(i, 0);
            ctx.lineTo(i, i % 50 ? 6 : 14);
        }
        ctx.fillText(Math.round(radius) + " px", radius / 2 - 25, -8);
    }
    ctx.stroke();
}

function newCanvas() {
    const el = document.createElement("canvas");
    el.width = 1200;
    el.height = 720;
    return el;
}
function jpeg(canvas) {
    for (const quality of [0.92, 0.8, 0.65, 0.5]) {
        const data = canvas.toDataURL("image/jpeg", quality);
        if (data.length < 460000) return data;
    }
    throw Error("Slide too detailed. Try a smaller selection.");
}
export async function loadSlide(call, page) {
    const { image } = await call("/slides/" + page);
    if (!image) return null;
    const img = new Image();
    img.src = image;
    await img.decode();
    return img;
}
export async function exportLesson(call, render, paper) {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: [1200, 720] });
    const [marks, slides] = await Promise.all([call("/board"), call("/slides")]);
    const images = new Set(slides);
    const byPage = new Map();
    for (const mark of marks) {
        const page = mark.data.page ?? 1;
        if (!byPage.has(page)) byPage.set(page, []);
        byPage.get(page).push(mark);
    }
    const pages = new Set([...images, ...byPage.keys()]);
    const canvas = newCanvas();
    let count = 0;
    for (const page of [...pages].sort((a, b) => a - b)) {
        const items = byPage.get(page) ?? [];
        const img = images.has(page) ? await loadSlide(call, page) : null;
        if (!items.length && !img) continue;
        if (count++) doc.addPage();
        render(canvas, items, null, paper, img);
        doc.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 1200, 720);
        // Give input and socket handlers time between exported pages.
        await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (!count) throw Error("Add content to the board first.");
    doc.save("lecture.pdf");
}
export async function pdfSlide(file) {
    if (file.size > 16000000) throw Error("Choose a PDF smaller than 16 MB.");
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
        maxImageSize: 16000000,
    });
    try {
        const doc = await task.promise;
        const answer = prompt("PDF page to import (1–" + doc.numPages + ")", "1");
        if (!answer) return;
        const n = Number(answer);
        if (!Number.isInteger(n) || n < 1 || n > doc.numPages) throw Error("Invalid PDF page");
        const page = await doc.getPage(n);
        const unit = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
            scale: Math.min(1200 / unit.width, 720 / unit.height),
        });
        const canvas = newCanvas();
        const ctx = canvas.getContext("2d");
        await page.render({
            canvasContext: ctx,
            viewport,
            transform: [1, 0, 0, 1, (1200 - viewport.width) / 2, (720 - viewport.height) / 2],
        }).promise;
        return jpeg(canvas);
    } finally {
        await task.destroy();
    }
}
export function codeSlide(editor) {
    const ed = editor.current,
        model = ed?.getModel(),
        sel = ed?.getSelection();
    if (!model || !sel || sel.isEmpty()) throw Error("Select code in Monaco before opening Board.");
    const lines = model.getValueInRange(sel).replaceAll("\t", "    ").split(/\r?\n/);
    if (lines.length > 26 || lines.some((l) => l.length > 90))
        throw Error("Select up to 26 lines of 90 characters each.");
    const canvas = newCanvas(),
        ctx = canvas.getContext("2d");
    ctx.fillStyle = "#11182b";
    ctx.fillRect(0, 0, 1200, 720);
    ctx.font = "20px monospace";
    lines.forEach((line, i) => {
        let x = 80;
        ctx.fillStyle = "#8293ad";
        ctx.fillText(String(sel.startLineNumber + i), 18, 44 + i * 25);
        for (const part of line.match(/\/\/.*|"[^"]*"|'[^']*'|\w+|./gu) || []) {
            ctx.fillStyle =
                /^(if|else|while|for|def|class|function|const|let|var|return|public|static|void|int|import|from|include|new|await|async|try|catch)$/.test(
                    part,
                )
                    ? "#d6a9ff"
                    : part.startsWith("//")
                      ? "#92a6b8"
                      : /^['"]/.test(part)
                        ? "#8be6ac"
                        : /^\d/.test(part)
                          ? "#ffba86"
                          : "#e3efff";
            ctx.fillText(part, x, 44 + i * 25);
            x += ctx.measureText(part).width;
        }
    });
    return jpeg(canvas);
}
