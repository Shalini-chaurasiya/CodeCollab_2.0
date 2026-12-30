export default function TypingIndicator({ typing }) {
    const names = [...new Map(Object.values(typing).map((p) => [p.userId, p.name])).values()];
    if (!names.length) return null;
    return (
        <div role="status" className="chat-hint">
            {names.length === 1
                ? names[0] + " is"
                : names.length === 2
                  ? names.join(" and ") + " are"
                  : names.length + " people are"}{" "}
            typing…
        </div>
    );
}
