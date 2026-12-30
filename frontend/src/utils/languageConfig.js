export const languageConfig = {
    javascript: {
        label: "JavaScript",
        extension: "js",
        filename: "index.js"
    },

    typescript: {
        label: "TypeScript",
        extension: "ts",
        filename: "index.ts"
    },

    python: {
        label: "Python",
        extension: "py",
        filename: "main.py"
    },

    cpp: {
        label: "C++",
        extension: "cpp",
        filename: "main.cpp"
    },

    c: {
        label: "C",
        extension: "c",
        filename: "main.c"
    },

    java: {
        label: "Java",
        extension: "java",
        filename: "Main.java"
    },

    go: {
        label: "Go",
        extension: "go",
        filename: "main.go"
    },

    rust: {
        label: "Rust",
        extension: "rs",
        filename: "main.rs"
    }
};

export function normalizeLanguage(language = "") {
    const value = String(language || "").toLowerCase().trim();

    const aliases = {
        "c++": "cpp",
        "c": "c",
        "js": "javascript",
        "ts": "typescript",
        "py": "python"
    };

    const normalized = aliases[value] || value;

    return languageConfig[normalized]
        ? normalized
        : "javascript";
}

export function getFileLanguage(filename) {
    const extension = filename.split(".").pop().toLowerCase();

    const extensions = {
        js: "javascript",
        jsx: "javascript",
        ts: "typescript",
        tsx: "typescript",
        py: "python",
        cpp: "cpp",
        hpp: "cpp",
        c: "c",
        h: "c",
        java: "java",
        go: "go",
        rs: "rust",
        json: "json",
        html: "html",
        css: "css",
        md: "markdown",
        txt: "plaintext"
    };

    return extensions[extension] || "plaintext";
}