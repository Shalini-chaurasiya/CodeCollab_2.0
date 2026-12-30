export function extractRoomCode(input = "") {
    const value = input.trim().toUpperCase();

    if (/^[A-Z0-9]{8}$/.test(value)) {
        return value;
    }

    try {
        const url = new URL(input.trim());

        const match = url.pathname.match(
            /^\/join\/([a-zA-Z0-9]{8})\/?$/
        );

        return match ? match[1].toUpperCase() : null;
    } catch {
        return null;
    }
}