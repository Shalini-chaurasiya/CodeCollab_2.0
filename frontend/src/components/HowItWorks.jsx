import { motion } from "framer-motion";
import { FolderPlus, UserPlus, Code2 } from "lucide-react";

const steps = [
    {
        icon: FolderPlus,
        title: "Create a Workspace",
        description: "Start a new coding room and create your project."
    },
    {
        icon: UserPlus,
        title: "Invite Your Team",
        description: "Share your room link with other developers."
    },
    {
        icon: Code2,
        title: "Build Together",
        description: "Write code and collaborate in real time."
    }
];

export default function HowItWorks() {
    return (
        <section
            id="how-it-works"
            className="scroll-mt-24 border-y border-white/5 bg-[#0c101e] px-6 py-24"
        >
            <div className="mx-auto max-w-6xl text-center">

                <span className="text-sm font-semibold text-violet-400">
                    SIMPLE WORKFLOW
                </span>

                <h2 className="mb-14 mt-4 text-4xl font-bold">
                    Start collaborating in three steps
                </h2>

                <div className="grid gap-10 md:grid-cols-3">
                    {steps.map((step, index) => {
                        const Icon = step.icon;

                        return (
                            <motion.div
                                key={step.title}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: index * 0.2 }}
                            >
                                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/10 text-violet-400">
                                    <Icon size={32} />
                                </div>

                                <p className="mb-3 text-sm text-violet-400">
                                    STEP 0{index + 1}
                                </p>

                                <h3 className="mb-3 text-xl font-semibold">
                                    {step.title}
                                </h3>

                                <p className="text-slate-400">
                                    {step.description}
                                </p>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}