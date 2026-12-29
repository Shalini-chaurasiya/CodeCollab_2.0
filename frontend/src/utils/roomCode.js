export const extractRoomCode = (input) => {
    const value = input.trim();

    if (/^[a-zA-Z0-9]{8}$/.test(value)) {
        return value.toUpperCase();
    }

    try {
        const url = new URL(value);

        if (url.origin !== window.location.origin) {
            return null;
        }

        const match = url.pathname.match(
            /^\/join\/([a-zA-Z0-9]{8})\/?$/
        );

        return match ? match[1].toUpperCase() : null;

    } catch {
        return null;
    }
};