import { motion } from "framer-motion";

const technologies = [
    { name: "React", color: "#61dafb" },
    { name: "Node.js", color: "#68a063" },
    { name: "Express", color: "#ffffff" },
    { name: "MongoDB", color: "#47a248" },
    { name: "Socket.IO", color: "#ffffff" },
    { name: "Redis", color: "#dc382d" },
    { name: "Yjs", color: "#a78bfa" },
    { name: "Docker", color: "#2496ed" },
    { name: "AWS", color: "#ff9900" },
    { name: "GitHub Actions", color: "#60a5fa" }
];

export default function TechStack() {
    return (
        <section id="tech-stack" className="scroll-mt-24 px-6 py-24">
            <div className="mx-auto max-w-6xl text-center">

                <span className="text-sm font-semibold text-violet-400">
                    MODERN TECHNOLOGY
                </span>

                <h2 className="mt-4 text-4xl font-bold">
                    Designed with powerful technologies
                </h2>

                <p className="mb-12 mt-4 text-slate-400">
                    A modern stack designed for performance and scalability.
                </p>

                <div className="flex flex-wrap justify-center gap-5">
                    {technologies.map((tech, index) => (
                        <motion.div
                            key={tech.name}
                            initial={{ opacity: 0, scale: 0.8 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            viewport={{ once: true }}
                            transition={{ delay: index * 0.06 }}
                            whileHover={{ scale: 1.08 }}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101321] px-6 py-4"
                        >
                            <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: tech.color }}
                            />

                            <span className="font-medium">
                                {tech.name}
                            </span>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}