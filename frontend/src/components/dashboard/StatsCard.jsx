import { motion } from "framer-motion";

export default function StatsCard({
    title,
    value,
    icon: Icon,
    color,
    background,
    description
}) {

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -3 }}
            className="rounded-2xl border border-white/10 bg-[#111525] p-5"
        >

            <div className="flex items-center justify-between">

                <p className="text-sm text-slate-400">
                    {title}
                </p>

                <div className={`rounded-xl p-3 ${background}`}>
                    <Icon size={21} className={color} />
                </div>

            </div>

            <h2 className="mt-3 text-3xl font-bold">
                {value}
            </h2>

            <p className="mt-2 text-xs text-slate-500">
                {description}
            </p>

        </motion.div>
    );
}