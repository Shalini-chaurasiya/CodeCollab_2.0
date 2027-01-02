import * as Y from "yjs";
import * as monaco from "monaco-editor";

const palette = ["#c4a1ff", "#43dfbe", "#ffaf74", "#72c3ff", "#ff8ac5", "#f1dc70"];
function range(model, from, to) {
    return monaco.Range.fromPositions(model.getPositionAt(from), model.getPositionAt(to));
}

// One binding per model. Both split panes edit the same Monaco text buffer.
export function bindSharedFile({ socket, roomId, file, model, patch, problem }) {
    const fileId = file._id;
    const address = { roomId, fileId };
    const doc = new Y.Doc();
    const text = doc.getText("code");
    const undo = new Y.UndoManager(text, { trackedOrigins: new Set([model]) });
    let stopped = false,
        ready = false,
        applying = false,
        sending = false,
        timer;
    let pending = file.livePending;
    let epoch = file.liveEpoch;
    let revision = file.revision;
    let operations = [];
    let flight = null;

    function fail(code) {
        if (stopped) return;
        ready = false;
        clearTimeout(timer);
        patch({ liveReady: false, liveError: true });
        problem(
            code === "LIMIT"
                ? "File exceeds the collaboration size limit. Download your draft."
                : "Sync paused for " + file.name + ". Download any draft before refreshing files.",
        );
    }
    function publish() {
        patch({
            content: model.getValue(),
            revision,
            livePending: pending,
            liveEpoch: epoch,
            liveReady: ready,
            canUndo: undo.canUndo(),
            canRedo: undo.canRedo(),
            liveError: false,
            ...(!pending ? { saved: model.getValue() } : {}),
        });
    }
    function send() {
        clearTimeout(timer);
        timer = null;
        if (!ready || !pending || sending || !socket.connected) return;
        sending = true;
        flight = pending;
        operations = [];
        socket
            .timeout(10000)
            .emit("editor:update", { ...address, epoch, update: flight }, (error, result) => {
                sending = false;
                if (stopped || !ready) return;
                if (error || !result?.success) return fail(result?.code);
                revision = Math.max(revision, result.revision);
                pending = operations.length ? Y.mergeUpdates(operations) : null;
                flight = null;
                publish();
                if (pending) timer = setTimeout(send, 100);
            });
    }
    function local(update, origin) {
        if (origin === "remote") return;
        if (flight) operations.push(update);
        pending = pending ? Y.mergeUpdates([pending, update]) : update;
        publish();
        if (!sending && !timer) timer = setTimeout(send, 100);
    }
    function apply(event, transaction) {
        if (transaction.origin === model) return;
        let offset = 0;
        const edits = [];
        for (const op of event.delta) {
            if (op.retain) offset += op.retain;
            if (op.delete) {
                edits.push({ range: range(model, offset, offset + op.delete), text: "" });
                offset += op.delete;
            }
            if (op.insert) edits.push({ range: range(model, offset, offset), text: op.insert });
        }
        applying = true;
        try {
            model.applyEdits(edits);
        } finally {
            applying = false;
        }
    }
    const edits = model.onDidChangeContent((event) => {
        if (!ready || applying) return;
        doc.transact(() => {
            for (const op of [...event.changes].sort((a, b) => b.rangeOffset - a.rangeOffset)) {
                if (op.rangeLength) text.delete(op.rangeOffset, op.rangeLength);
                if (op.text) text.insert(op.rangeOffset, op.text);
            }
        }, model);
    });
    function matches(data) {
        return data.roomId === roomId && data.fileId === fileId;
    }
    function remote(message) {
        if (!ready || !matches(message)) return;
        if (message.epoch !== epoch) return fail("CONFLICT");
        Y.applyUpdate(doc, new Uint8Array(message.update), "remote");
        revision = Math.max(revision, message.revision);
        publish();
    }
    function invalidate(message) {
        if (!matches(message)) return;
        if (pending) return fail("CONFLICT");
        // The workspace refreshes clean buffers on files:changed.
        ready = false;
        patch({liveReady:false, liveError:true});
    }
    socket.on("editor:update", remote);
    socket.on("editor:invalidate", invalidate);
    socket.timeout(9000).emit("editor:open", address, (error, result) => {
        if (stopped) return;
        if (error || !result?.success) return fail(result?.code);
        if (pending && result.epoch !== epoch) return fail("CONFLICT");
        epoch = result.epoch;
        revision = result.revision;
        Y.applyUpdate(doc, new Uint8Array(result.state), "remote");
        if (pending) Y.applyUpdate(doc, pending, "remote");
        model.setEOL(monaco.editor.EndOfLineSequence.LF);
        if (model.getValue() !== text.toString()) model.setValue(text.toString());
        text.observe(apply);
        doc.on("update", local);
        ready = true;
        publish();
        send();
    });

    return {
        undo(redo) {
            if (ready) {
                undo.stopCapturing();
                if (redo) undo.redo();
                else undo.undo();
                undo.stopCapturing();
                patch({ canUndo: undo.canUndo(), canRedo: undo.canRedo() });
            }
        },
        flush: send,
        dispose() {
            clearTimeout(timer);
            if (ready && pending && socket.connected) {
                // Idempotent resend covers edits queued behind an outstanding acknowledgement.
                const sent = pending;
                socket
                    .timeout(10000)
                    .emit("editor:update", { ...address, epoch, update: sent }, (err, result) => {
                        if (!err && result?.success)
                            patch({ confirmed: sent, revision: result.revision });
                    });
            }
            stopped = true;
            if (socket.connected) socket.emit("editor:close", address);
            socket.off("editor:update", remote);
            socket.off("editor:invalidate", invalidate);
            edits.dispose();
            undo.destroy();
            doc.destroy();
        },
    };
}

export function bindCursors(socket, editor, roomId, fileId, epoch) {
    const model = editor.getModel();
    const peers = new Map();
    let timer;
    function send() {
        timer = null;
        if (!socket.connected || !editor.hasTextFocus()) return;
        const selection = editor.getSelection();
        socket.volatile.emit("editor:cursor", {
            fileId,
            anchor: model.getOffsetAt(selection.getSelectionStart()),
            head: model.getOffsetAt(selection.getPosition()),
            line: selection.getPosition().lineNumber,
        });
    }
    function queue() {
        if (!timer) timer = setTimeout(send, 70);
    }
    const selection = editor.onDidChangeCursorSelection(queue);
    const focus = editor.onDidFocusEditorText(queue);
    function clear(peer) {
        const record = peers.get(peer);
        if (!record) return;
        clearTimeout(record.timer);
        record.decorations.clear();
        editor.removeContentWidget(record.widget);
        peers.delete(peer);
    }
    function receive(msg) {
        if (msg.roomId !== roomId || msg.fileId !== fileId || msg.epoch !== epoch) return;
        if (msg.clear) return clear(msg.peer);
        const { anchor, head, name, userId, peer } = msg;
        const colorIndex = parseInt(userId.slice(-6), 16) % palette.length;
        const color = palette[colorIndex];
        const ranges = [
            {
                range: range(model, Math.min(anchor, head), Math.max(anchor, head)),
                options: { className: "peer-selection-" + colorIndex },
            },
            {
                range: range(model, head, head),
                options: {
                    beforeContentClassName: "peer-caret-" + colorIndex,
                    showIfCollapsed: true,
                },
            },
        ];
        const existing = peers.get(peer);
        if (existing && existing.userId === userId) {
            clearTimeout(existing.timer);
            existing.widget.getDomNode().textContent = name;
            existing.decorations.set(ranges);
            editor.layoutContentWidget(existing.widget);
            existing.timer = setTimeout(() => clear(peer), 15000);
            return;
        }
        clear(peer);
        const node = document.createElement("span");
        node.className = "peer-label";
        node.style.backgroundColor = color;
        node.textContent = name;
        const decorations = editor.createDecorationsCollection(ranges);
        const widget = {
            getId: () => "peer-" + peer,
            getDomNode: () => node,
            getPosition: () => ({
                position: decorations.getRange(1)?.getStartPosition() || model.getPositionAt(head),
                preference: [
                    monaco.editor.ContentWidgetPositionPreference.ABOVE,
                    monaco.editor.ContentWidgetPositionPreference.BELOW,
                ],
            }),
        };
        editor.addContentWidget(widget);
        peers.set(peer, { userId, decorations, widget, timer: setTimeout(() => clear(peer), 15000) });
    }
    socket.on("editor:cursor", receive);
    queue();
    return () => {
        clearTimeout(timer);
        selection.dispose();
        focus.dispose();
        socket.off("editor:cursor", receive);
        for (const peer of peers.keys()) clear(peer);
    };
}
