import { languageConfig } from "../../utils/languageConfig";
import defaultCode from "../../utils/defaultCode";

export const languages = {
    ...languageConfig,
    html: { label: "HTML", filename: "index.html" },
    css: { label: "CSS", filename: "style.css" },
    json: { label: "JSON", filename: "data.json" },
    markdown: { label: "Markdown", filename: "README.md" },
    plaintext: { label: "Plain text", filename: "notes.txt" },
};
export const templates = {
    ...defaultCode,
    html: '<!doctype html>\n<html lang="en">\n<head><title>CodeCollab</title></head>\n<body>\n    <main>Hello!</main>\n</body>\n</html>',
    css: "body {\n    margin: 0;\n    font-family: system-ui;\n}",
    json: '{\n    "name": "CodeCollab"\n}',
    markdown: "# Project\n\n## Getting started\n",
    plaintext: "Notes\n",
};
