import api from "./api.js";

export default function fileService(roomId) {
    const base = "/rooms/" + encodeURIComponent(roomId) + "/files";
    const payload = (response) => response.data.data;
    return {
        list: async () => payload(await api.get(base)).files,
        create: async (name, content, parentId, kind) =>
            payload(await api.post(base, { name, content, parentId, kind })).file,
        save: async ({ _id, content, revision }) =>
            payload(await api.patch(base + "/" + _id, { content, revision })).file,
        rename: async ({ _id, revision }, name) =>
            payload(await api.patch(base + "/" + _id + "/rename", { name, revision })).file,
        transfer: async (file, parentId, copy) =>
            payload(
                await api.post(base + "/" + file._id + "/transfer", {
                    revision: file.revision,
                    parentId,
                    copy,
                }),
            ).file,
        trash: async () => payload(await api.get(base + "/trash")).files,
        restore: async (file) => payload(await api.post(base + "/" + file._id + "/restore")).file,
        versions: async (id, params) =>
            payload(await api.get(base + "/" + id + "/versions", { params })),
        checkpoint: async (id, body) =>
            payload(await api.post(base + "/" + id + "/versions", body)),
        restoreVersion: async (id, version, revision) =>
            payload(
                await api.post(base + "/" + id + "/versions/" + version + "/restore", { revision }),
            ),
        remove: (file, recursive = false, expected) =>
            api.delete(base + "/" + file._id, {
                data: { revision: file.revision, recursive, expected },
            }),
    };
}
