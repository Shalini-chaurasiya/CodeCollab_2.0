import api from "./api.js";

const roomService = {

    createRoom: async (roomData) => {
        const response = await api.post("/rooms", roomData);
        return response.data;
    },

    getMyRooms: async () => {
        const response = await api.get("/rooms");
        return response.data;
    },

    getPublicRooms: async () => {
        const response = await api.get("/rooms/public");
        return response.data;
    },

    getRoomById: async (roomId) => {
        const response = await api.get(`/rooms/${roomId}`);
        return response.data;
    },

    joinRoom: async (roomCode) => {
        const response = await api.post("/rooms/join", {
            roomCode
        });

        return response.data;
    },

    joinPublicRoom: async (roomId) => {
        const response = await api.post(
            `/rooms/${roomId}/join-public`
        );

        return response.data;
    },

    getJoinRequests: async (roomId) => {
        const response = await api.get(
            `/rooms/${roomId}/requests`
        );

        return response.data;
    },

    approveJoinRequest: async (roomId, userId) => {
        const response = await api.patch(
            `/rooms/${roomId}/requests/${userId}/approve`
        );

        return response.data;
    },

    rejectJoinRequest: async (roomId, userId) => {
        const response = await api.patch(
            `/rooms/${roomId}/requests/${userId}/reject`
        );

        return response.data;
    },

    endRoom: async (roomId) => {
        const response = await api.patch(
            `/rooms/${roomId}/end`
        );

        return response.data;
    }
};

export default roomService;