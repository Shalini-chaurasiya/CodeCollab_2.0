export default function FileAvatars({ file, activity, user }) {
    const people = [
        ...new Map(
            activity.rows
                .filter((p) => p.fileId === file._id && p.userId !== user)
                .map((p) => [p.userId, p.name]),
        ).values(),
    ];
    if (!people.length) return null;
    return (
        <span className="file-avatars" title={"Viewing: " + people.join(", ")}>
            {people.slice(0, 3).map((name, i) => (
                <span key={i}>{name[0]?.toUpperCase()}</span>
            ))}
            {people.length > 3 && <span>+{people.length - 3}</span>}
        </span>
    );
}
