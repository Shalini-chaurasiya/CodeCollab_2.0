import { motion } from "framer-motion";
import { GitFork } from "lucide-react";

export default function GithubButton() {

    const handleGithubLogin = () => {

        window.location.href =
            `${import.meta.env.VITE_API_URL}/auth/github`;
    };

    return (
        <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleGithubLogin}
            className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-violet-500/50 hover:bg-white/10"
        >
            <GitFork size={21} />

            GitHub

        </motion.button>
    );
}