import api from "./api.js";

const authService = {
    register: async (userData) => {
        const response = await api.post(
            "/auth/register",
            userData
        );

        return response.data;
    },

    login: async (userData) => {
        const response = await api.post(
            "/auth/login",
            userData
        );

        return response.data;
    },

    logout: async () => {
        const response = await api.post("/auth/logout");

        return response.data;
    },

    getSession: async () => {
        const response = await api.get("/auth/session");
        return response.data;
    },

    getMe: async () => {
        const response = await api.get("/auth/me");

        return response.data;
    }
};

export default authService;