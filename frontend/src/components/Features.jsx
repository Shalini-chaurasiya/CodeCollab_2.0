import { motion } from "framer-motion";
import {
    Zap,
    Users,
    Code2,
    MessageSquare,
    ShieldCheck,
    Cloud
} from "lucide-react";

const features = [
    {
        icon: Zap,
        title: "Real-Time Synchronization",
        description: "See code changes instantly as your teammates type."
    },
    {
        icon: Users,
        title: "Live Collaboration",
        description: "Work together with shared rooms and live developer cursors."
    },
    {
        icon: Code2,
        title: "Powerful Code Editor",
        description: "Enjoy syntax highlighting and a professional coding workspace."
    },
    {
        icon: MessageSquare,
        title: "Integrated Chat",
        description: "Communicate with your teammates without leaving the editor."
    },
    {
        icon: ShieldCheck,
        title: "Secure Workspaces",
        description: "Protect your projects with authentication and access controls."
    },
    {
        icon: Cloud,
        title: "Cloud Architecture",
        description: "Designed for scalable and reliable AWS infrastructure."
    }
];

export default function Features() {
    return (
        <section
            id="features"
            className="scroll-mt-24 px-6 py-24"
        >
            <div className="mx-auto max-w-7xl">

                <div className="mb-14 text-center">
                    <span className="text-sm font-semibold text-violet-400">
                        POWERFUL FEATURES
                    </span>

                    <h2 className="mt-4 text-4xl font-bold md:text-5xl">
                        Everything you need to build together
                    </h2>

                    <p className="mt-4 text-slate-400">
                        One workspace. Endless possibilities.
                    </p>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((feature, index) => {
                        const Icon = feature.icon;

                        return (
                            <motion.div
                                key={feature.title}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: index * 0.1 }}
                                whileHover={{ y: -6 }}
                                className="rounded-2xl border border-white/10 bg-[#101321] p-8 transition-colors hover:border-violet-500/50"
                            >
                                <div className="mb-6 inline-flex rounded-xl bg-violet-500/15 p-3 text-violet-400">
                                    <Icon size={26} />
                                </div>

                                <h3 className="mb-3 text-xl font-semibold">
                                    {feature.title}
                                </h3>

                                <p className="leading-relaxed text-slate-400">
                                    {feature.description}
                                </p>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}