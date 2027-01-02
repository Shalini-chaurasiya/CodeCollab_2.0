import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

export function redisOptions(env) {
    if (!env.REDIS_ENABLED || env.REDIS_ENABLED === "false") return null;
    if (env.REDIS_ENABLED !== "true") throw new Error("Invalid REDIS_ENABLED");
    let url;
    try {
        url = new URL(env.REDIS_URL);
    } catch {
        throw new Error("Invalid REDIS_URL");
    }
    const local = ["127.0.0.1", "[::1]"].includes(url.hostname);
    const development = ["development", "test"].includes(env.NODE_ENV);
    if (url.protocol !== "rediss:" && !(development && local && url.protocol === "redis:"))
        throw new Error("Redis requires TLS outside local development and tests");
    const key = env.REDIS_PREFIX || "codecollab";
    if (!/^[a-zA-Z0-9_-]+$/.test(key)) throw new Error("Invalid REDIS_PREFIX");
    return { key, url: url.href };
}

export async function connectRedis(env = process.env) {
    const options = redisOptions(env);
    if (!options) return null;
    const pub = createClient({
        url: options.url,
        RESP: 2,
        disableOfflineQueue: true,
        socket: {
            connectTimeout: 5000,
            reconnectStrategy: (attempt) => Math.min(250 * 2 ** attempt, 5000),
        },
    });
    const sub = pub.duplicate();
    const clients = [pub, sub];
    let closing = false;
    let subscribed = false;
    let timer;
    const ready = () => !closing && subscribed && clients.every((client) => client.isReady);
    for (const client of clients) {
        client.on("error", () => {
            if (!closing) console.warn("Redis connection error");
        });
        client.on("reconnecting", () => {
            if (!closing) console.warn("Redis reconnecting");
        });
    }

    async function close() {
        closing = true;
        await Promise.allSettled(clients.map(async (client) => {
            if (client.isReady) await client.close();
            else if (client.isOpen) client.destroy();
        }));
    }

    // The adapter fires these commands without awaiting their promises.
    const subscriptions = [];
    function command(client, name) {
        return (...args) => {
            const pending = client[name](...args);
            pending.catch(() => {
                if (!closing) console.warn("Redis adapter command failed");
            });
            if (name === "subscribe" || name === "pSubscribe") subscriptions.push(pending);
            return pending;
        };
    }
    function guarded(client) {
        const commands = new Set(["publish", "subscribe", "pSubscribe", "unsubscribe", "pUnsubscribe"]);
        return new Proxy(client, {
            get(target, name) {
                if (commands.has(name)) return command(target, name);
                const value = target[name];
                return typeof value === "function" ? value.bind(target) : value;
            },
        });
    }
    const adapter = createAdapter(guarded(pub), guarded(sub), { key: options.key });
    const deadline = () => new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Redis startup timed out")), 10000);
    });
    try {
        await Promise.race([Promise.all(clients.map((client) => client.connect())), deadline()]);
    } catch {
        await close();
        throw new Error("Redis connection failed");
    } finally {
        clearTimeout(timer);
    }
    return {
        ready, close,
        install(io) {
            io.adapter(adapter);
        },
        async waitForSubscriptions() {
            try {
                await Promise.race([Promise.all(subscriptions), deadline()]);
                subscribed = true;
            } finally {
                clearTimeout(timer);
            }
        },
    };
}
