import "dotenv/config";
import net from "node:net";
import tls from "node:tls";

function probe() {
    const { hostname, port, protocol } = new URL(process.env.REDIS_URL);
    if (!hostname || !["redis:", "rediss:"].includes(protocol)) throw new Error();
    const host = hostname.replace(/^\[|\]$/g, "");
    const options = { host, port: Number(port || 6379) };
    const secure = protocol === "rediss:";
    const socket = secure
        ? tls.connect({ ...options, servername: net.isIP(host) ? undefined : host, rejectUnauthorized: true })
        : net.connect(options);
    process.exitCode = 1;
    const deadline = setTimeout(() => socket.destroy(), 8000);
    socket.once(secure ? "secureConnect" : "connect", () => socket.write("PING\r\n"));
    let response = "";
    socket.on("data", (chunk) => {
        response += chunk.toString("ascii");
        if (!response.includes("\r\n") && response.length < 1024) return;
        if (response.startsWith("-NOAUTH ")) {
            console.log("Redis reachable. Authentication required. No credentials sent.");
            process.exitCode = 0;
        } else if (response.startsWith("+PONG\r\n")) {
            console.log("Redis reachable. PING accepted without authentication.");
            process.exitCode = 0;
        }
        socket.destroy();
    });
    socket.once("error", () => socket.destroy());
    socket.once("close", () => {
        clearTimeout(deadline);
        if (process.exitCode) console.error("Redis probe failed or returned an unexpected response.");
    });
}

try {
    probe();
} catch {
    console.error("Check REDIS_URL and connection settings.");
    process.exitCode = 1;
}