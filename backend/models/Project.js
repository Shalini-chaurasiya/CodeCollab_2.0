import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },

        language: {
            type: String,
            enum: [
                "JavaScript",
                "TypeScript",
                "Python",
                "C++",
                "C",
                "Java",
                "Go",
                "Rust"
            ],
            default: "JavaScript"
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        members: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ]
    },
    {
        timestamps: true
    }
);

projectSchema.index({ owner: 1, updatedAt: -1 });
projectSchema.index({ members: 1, updatedAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;