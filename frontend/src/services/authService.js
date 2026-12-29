import api from "./api.js";

export async function getSession() {
    const response = await api.get("/auth/session");
    return response.data;
}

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

        const response = await api.post(
            "/auth/logout"
        );

        return response.data;
    },


    getSession,

    getMe: async () => {

        const response = await api.get(
            "/auth/me"
        );

        return response.data;
    },


    forgotPassword: async (email) => {

        const response = await api.post(
            "/auth/forgot-password",
            { email }
        );

        return response.data;
    },


    resetPassword: async (token, password) => {

        const response = await api.post(
            `/auth/reset-password/${encodeURIComponent(token)}`,
            { password }
        );

        return response.data;
    }
};

export default authService;