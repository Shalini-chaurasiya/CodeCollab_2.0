import api from "./api";

const path = (room) => "/rooms/" + room + "/messages";
export async function history(room, params) {
    return (await api.get(path(room), { params })).data;
}
export async function markArchive(room, id) {
    await api.post(path(room) + "/read", { id });
}
export async function submit(socket, roomId, action, payload) {
    if (!socket?.connected) throw new Error("Disconnected");
    const result = await socket.timeout(8000).emitWithAck("chat:" + action, { roomId, ...payload });
    if (!result?.success) throw new Error("Chat request rejected");
    return result.message;
}
