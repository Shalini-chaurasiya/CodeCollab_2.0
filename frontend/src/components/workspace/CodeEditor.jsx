import { bindSharedFile, bindCursors } from "../../services/sharedEditor";
import { useLayoutEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
import JsonWorker from "monaco-editor/language/json/json.worker.js?worker";
import CssWorker from "monaco-editor/language/css/css.worker.js?worker";
import HtmlWorker from "monaco-editor/language/html/html.worker.js?worker";
import TypeScriptWorker from "monaco-editor/language/typescript/ts.worker.js?worker";

self.MonacoEnvironment = {
    getWorker(_, label) {
        if (label === "json") return new JsonWorker();
        if (["css", "scss", "less"].includes(label)) return new CssWorker();
        if (["html", "handlebars", "razor"].includes(label)) return new HtmlWorker();
        if (["typescript", "javascript"].includes(label)) return new TypeScriptWorker();
        return new EditorWorker();
    },
};

export default function CodeEditor({
    file,
    roomId,
    settings,
    focusRef,
    change,
    position,
    diagnose,
    primary,
    readOnly,
    live,
    socket,
    syncPatch,
    problem,
    binding,
    setBinding,
}) {
    const initialTheme = useRef(settings.theme);
    const container = useRef(null);
    const instance = useRef(null);
    const views = useRef(new Map());
    const callbacks = useRef(null);
    useLayoutEffect(() => {
        callbacks.current = { change, position, diagnose, file, syncPatch, problem };
    });

    useLayoutEffect(() => {
        const editor = monaco.editor.create(container.current, {
            model: null,
            theme: initialTheme.current,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            padding: { top: 14 },
            autoIndent: "full",
            autoClosingBrackets: "always",
            autoClosingQuotes: "always",
            folding: true,
            matchBrackets: "always",
            bracketPairColorization: { enabled: true },
            renderLineHighlight: "all",
            quickSuggestions: true,
            parameterHints: { enabled: true },
            formatOnPaste: true,
            formatOnType: true,
            insertSpaces: true,
            detectIndentation: false,
        });
        instance.current = editor;
        const focus = () => {
            focusRef.current = editor;
            callbacks.current.position(editor.getPosition() || { lineNumber: 1, column: 1 });
        };
        if (primary) focus();
        editor.onDidFocusEditorText(focus);
        editor.onDidChangeCursorPosition((e) => {
            if (focusRef.current === editor) callbacks.current.position(e.position);
        });
        return () => {
            if (focusRef.current === editor) focusRef.current = null;
            editor.dispose();
        };
    }, [focusRef, primary]);

    useLayoutEffect(() => {
        instance.current.updateOptions({ readOnly });
    }, [readOnly]);
    const path = roomId + "/" + file._id + "/" + file.name;
    const initial = useRef(file.content);
    useLayoutEffect(() => {
        initial.current = file.content;
    }, [file.content]);
    useLayoutEffect(() => {
        const editor = instance.current;
        const uri = monaco.Uri.parse("file:///" + path);
        const model =
            monaco.editor.getModel(uri) ||
            monaco.editor.createModel(initial.current, undefined, uri);
        const states = views.current;
        editor.setModel(model);
        if (states.has(path)) editor.restoreViewState(states.get(path));
        if (primary) {
            focusRef.current = editor;
            callbacks.current.position(editor.getPosition());
        }
        const edits =
            primary &&
            !live &&
            model.onDidChangeContent(() => callbacks.current.change(model.getValue()));
        const report = () =>
            callbacks.current.diagnose(monaco.editor.getModelMarkers({ resource: uri }));
        if (primary) report();
        const markers =
            primary &&
            monaco.editor.onDidChangeMarkers((uris) => {
                if (uris.some((u) => u.toString() === uri.toString())) report();
            });
        return () => {
            if (primary) {
                if (edits) edits.dispose();
                markers.dispose();
            }
            if (editor.getModel()) {
                states.set(path, editor.saveViewState());
                editor.setModel(null);
            }
            if (!model.isAttachedToEditor()) model.dispose();
        };
    }, [path, primary, focusRef, live]);

    useLayoutEffect(() => {
        const model = instance.current.getModel();
        if (!live && model.getValue() !== file.content) model.setValue(file.content);
    }, [file.content, path, live]);

    useLayoutEffect(() => {
        const editor = instance.current;
        const model = editor.getModel();
        monaco.editor.setModelLanguage(model, file.language === "c" ? "cpp" : file.language);
        const {
            theme,
            fontFamily,
            fontSize,
            lineHeight,
            tabSize,
            minimap,
            wordWrap,
            lineNumbers,
            cursorStyle,
            cursorBlinking,
            renderWhitespace,
        } = settings;
        monaco.editor.setTheme(theme);
        model.updateOptions({ tabSize, insertSpaces: true });
        editor.updateOptions({
            fontFamily,
            fontSize,
            lineHeight,
            tabSize,
            minimap: { enabled: minimap },
            wordWrap: wordWrap ? "on" : "off",
            lineNumbers: lineNumbers ? "on" : "off",
            cursorStyle,
            cursorBlinking,
            renderWhitespace,
        });
    }, [file.language, path, settings]);
    useLayoutEffect(() => {
        if (!live || !primary || !socket) return;
        const { file: entry, syncPatch, problem } = callbacks.current;
        const session = bindSharedFile({
            socket,
            roomId,
            file: entry,
            model: instance.current.getModel(),
            patch: syncPatch,
            problem,
        });
        setBinding(session);
        return () => {
            setBinding(null);
            session.dispose();
            syncPatch({ liveReady: false });
        };
    }, [live, primary, path, socket, roomId, file.reloadId, setBinding]);
    useLayoutEffect(() => {
        if (!live || !socket || !file.liveReady) return;
        return bindCursors(socket, instance.current, roomId, file._id, file.liveEpoch);
    }, [live, socket, path, roomId, file._id, file.liveEpoch, file.liveReady]);
    useLayoutEffect(() => {
        if (!live) return;
        const listener = instance.current.onKeyDown((e) => {
            if (
                !(e.ctrlKey || e.metaKey) ||
                ![monaco.KeyCode.KeyZ, monaco.KeyCode.KeyY].includes(e.keyCode)
            )
                return;
            e.preventDefault();
            e.stopPropagation();
            if (!readOnly) binding.current?.undo(e.shiftKey || e.keyCode === monaco.KeyCode.KeyY);
        });
        return () => listener.dispose();
    }, [live, readOnly, binding]);
    return <div ref={container} className="editor-pane" />;
}
