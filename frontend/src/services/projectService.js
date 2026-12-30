import api from "./api.js";

const projectService = {

    createProject: async (projectData) => {
        const response = await api.post(
            "/projects",
            projectData
        );

        return response.data;
    },

    getMyProjects: async () => {
        const response = await api.get("/projects");

        return response.data;
    },

    getSharedProjects: async () => {
        const response = await api.get("/projects/shared");

        return response.data;
    },

    getProjectById: async (projectId) => {
        const response = await api.get(
            `/projects/${projectId}`
        );

        return response.data;
    },

    updateProject: async (projectId, projectData) => {
        const response = await api.patch(
            `/projects/${projectId}`,
            projectData
        );

        return response.data;
    },

    deleteProject: async (projectId) => {
        const response = await api.delete(
            `/projects/${projectId}`
        );

        return response.data;
    }
};

export default projectService;