import { randomUUID } from "node:crypto";
import Activity from "../models/Activity.js";
import { expiry, safe, refreshActivity } from "./notificationService.js";

// Only pass short event descriptions. Never serialize request bodies or documents.
export function activity(actor, category, description, { room, project, key = randomUUID() }) {
    return safe(
        Activity.create({
            actor,
            category,
            description,
            room: room?._id,
            project: project?._id,
            resourceName: room?.name || project?.name,
            key,
            removeAt: expiry(),
        }).then(() => {
            const audience = room
                ? [room.host, ...(room.participants || [])]
                : [project?.owner, ...(project?.members || [])];
            refreshActivity(
                [actor, ...audience].filter(
                    (id) => !room?.blocked?.some((x) => String(x) === String(id)),
                ),
            );
        }),
    );
}
