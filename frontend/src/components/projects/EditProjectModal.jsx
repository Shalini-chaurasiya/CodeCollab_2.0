import ProjectFormModal from "./ProjectFormModal.jsx";
import projectService from "../../services/projectService.js";

export default function EditProjectModal({
    project,
    onClose,
    onUpdated
}) {
    const handleUpdate = async (projectData) => {
        const data = await projectService.updateProject(
            project._id,
            projectData
        );

        onUpdated?.(data.project);
    };

    return (
        <ProjectFormModal
            project={project}
            onClose={onClose}
            onSubmit={handleUpdate}
        />
    );
}