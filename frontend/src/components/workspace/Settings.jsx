const defaults = {
    theme: "vs-dark",
    fontFamily: "Consolas, monospace",
    fontSize: 15,
    lineHeight: 22,
    tabSize: 4,
    wordWrap: true,
    minimap: true,
    lineNumbers: true,
    autoSave: false,
    formatOnSave: false,
    cursorStyle: "line",
    cursorBlinking: "blink",
    renderWhitespace: "selection",
};
const fields = {
    theme: ["Theme", ["vs-dark", "vs", "hc-black"]],
    fontFamily: [
        "Font",
        ["Consolas, monospace", "Cascadia Code, monospace", "Courier New, monospace", "monospace"],
    ],
    fontSize: ["Font size", [12, 13, 14, 15, 16, 18, 20, 22, 24]],
    tabSize: ["Tab size", [2, 4, 8]],
    lineHeight: ["Line height", [18, 20, 22, 24, 28, 32, 36]],
    wordWrap: ["Word wrap"],
    minimap: ["Minimap"],
    lineNumbers: ["Line numbers"],
    autoSave: ["Auto-save all drafts after 1.2 s"],
    formatOnSave: ["Format on save"],
    cursorStyle: ["Cursor", ["line", "block", "underline"]],
    cursorBlinking: ["Blinking", ["blink", "smooth", "phase", "expand", "solid"]],
    renderWhitespace: ["Whitespace", ["none", "boundary", "selection", "trailing", "all"]],
};
export default function Settings({ settings, set }) {
    return (
        <div className="stack">
            {Object.entries(fields).map(([key, [label, options]]) => (
                <label key={key}>
                    {label}
                    {options ? (
                        <select
                            value={settings[key]}
                            onChange={(e) =>
                                set({
                                    ...settings,
                                    [key]:
                                        typeof defaults[key] === "number"
                                            ? Number(e.target.value)
                                            : e.target.value,
                                })
                            }
                        >
                            {options.map((v) => (
                                <option key={v} value={v}>
                                    {{
                                        "vs-dark": "Dark",
                                        vs: "Light",
                                        "hc-black": "High contrast",
                                    }[v] || v}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <input
                            type="checkbox"
                            checked={settings[key]}
                            onChange={(e) => set({ ...settings, [key]: e.target.checked })}
                        />
                    )}
                </label>
            ))}
        </div>
    );
}
Settings.defaults = defaults;
