export function check(ok, message = "Invalid request", status = 400) {
    if (!ok) throw Object.assign(new Error(message), { publicStatus: status });
}
export function text(value, max, allowEmpty = false) {
    check(
        typeof value === "string" &&
            (allowEmpty || value.trim()) &&
            Buffer.byteLength(value) <= max,
        "Invalid or oversized text",
    );
    return value;
}
