import helmet from "helmet";
import cors from "cors";

export function validateProduction(env) {
    if (env.NODE_ENV !== "production") return;
    if (env.COMPOSE_PROFILES?.split(",").includes("local"))
        throw new Error("Local data services are for development and test only");
    const required = ["JWT_SECRET", "SESSION_SECRET", "MONGO_URI", "CLIENT_URL",
        "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL"];
    if (Object.keys(env).some(k => k.startsWith("GITHUB_") && env[k]))
        required.push("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "GITHUB_CALLBACK_URL");
    if (required.some(key => !env[key]?.trim()) ||
        [env.JWT_SECRET, env.SESSION_SECRET].some(s => Buffer.byteLength(s.trim()) < 32) ||
        env.JWT_SECRET === env.SESSION_SECRET) throw new Error("Invalid production configuration");
    for (const key of ["CLIENT_URL", "GOOGLE_CALLBACK_URL", "GITHUB_CALLBACK_URL"]) {
        if (!env[key]) continue;
        const url = new URL(env[key]);
        if (url.protocol !== "https:" || url.username || url.password || url.hostname.includes("*") ||
            (key === "CLIENT_URL" && url.origin !== env[key].replace(/\/$/, "")))
            throw new Error("Invalid production origin");
    }
}

export function protect(app) {
    const origin = new URL(process.env.CLIENT_URL).origin;
    app.disable("x-powered-by");
    // Only opt in behind a local proxy which replaces forwarded headers.
    if (process.env.TRUST_LOOPBACK_PROXY === "true") app.set("trust proxy","loopback");
    app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: {
        defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"]
    } }, strictTransportSecurity: process.env.NODE_ENV === "production" ? {} : false }));
    app.use((req,res,next) => {
        res.set("Cache-Control","no-store");
        if (["GET","HEAD","OPTIONS"].includes(req.method)) return next();
        const source = req.get("origin");
        if (source !== undefined ? source === origin :
            process.env.NODE_ENV !== "production" && !req.get("sec-fetch-site") && !req.get("referer"))
            return next();
        res.status(403).json({message:"Untrusted request origin"});
    });
    app.use(cors({origin: (value, done) => done(null, value === origin), credentials:true}));
}

function safe(value, depth = 0) {
    if (!value || typeof value !== "object") return true;
    return depth <= 32 && Object.keys(value).every(key =>
        !key.startsWith("$") && !key.includes(".") &&
        !["__proto__", "prototype", "constructor"].includes(key) && safe(value[key],depth+1));
}

export function validateKeys(req,res,next) {
    if (safe(req.body) && safe(req.query)) return next();
    res.status(400).json({message:"Invalid request fields"});
}
