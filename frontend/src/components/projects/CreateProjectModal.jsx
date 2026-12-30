import ProjectFormModal from "./ProjectFormModal.jsx";
import projectService from "../../services/projectService.js";

export default function CreateProjectModal({
    onClose,
    onCreated
}) {
    const handleCreate = async (projectData) => {
        const data = await projectService.createProject(
            projectData
        );

        onCreated?.(data.project);
    };

    return (
        <ProjectFormModal
            onClose={onClose}
            onSubmit={handleCreate}
        />
    );
}