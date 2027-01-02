import '../workspace/monacoWorkers';
import { useMemo, useState } from "react";
import { editor } from "monaco-editor";
import { Copy } from "lucide-react";
import { Tool } from "../workspace/Tools";

export default function CodeSnippetMessage({ content, language, copy }) {
    const [expanded, expand] = useState(false);
    const tokens = useMemo(() => {
        try {
            return editor.tokenize(content, language);
        } catch {
            return [];
        }
    }, [content, language]);
    const lines = content.split(/\r?\n/);
    return (
        <div className="chat-code">
            <div className="flex items-center justify-between pl-2">
                {language}
                <Tool label="Copy code" icon={Copy} onClick={copy} />
            </div>
            <pre>
                <code>
                    {lines.slice(0, expanded ? lines.length : 8).map((line, i) => (
                        <div key={i}>
                            {tokens[i]?.length
                                ? tokens[i].map((t, j) => (
                                      <span key={j} data-kind={t.type.split(".")[0]}>
                                          {line.slice(t.offset, tokens[i][j + 1]?.offset)}
                                      </span>
                                  ))
                                : line || " "}
                        </div>
                    ))}
                </code>
            </pre>
            {lines.length > 8 && (
                <button onClick={() => expand(!expanded)}>
                    {expanded ? "Collapse" : "Show all " + lines.length + " lines"}
                </button>
            )}
        </div>
    );
}
