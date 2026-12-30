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
        remove: (file) => api.delete(base + "/" + file._id, { data: { revision: file.revision } }),
    };
}
