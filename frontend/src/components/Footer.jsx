import { Link } from "react-router-dom";
import { Code2, GitFork, ArrowRight } from "lucide-react";

export default function Footer() {
    return (
        <footer className="border-t border-white/10">

            <div className="bg-gradient-to-b from-violet-950/30 to-transparent px-6 py-20 text-center">

                <h2 className="text-4xl font-bold">
                    Ready to build something amazing?
                </h2>

                <p className="mb-8 mt-5 text-slate-400">
                    Great software starts with great collaboration.
                </p>

                <Link
                    to="/register"
                    className="inline-flex items-center gap-3 rounded-xl bg-violet-600 px-7 py-4 font-semibold hover:bg-violet-500"
                >
                    Get Started
                    <ArrowRight size={18} />
                </Link>
            </div>

            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 border-t border-white/10 px-6 py-8">

                <Link to="/" className="flex items-center gap-2">
                    <Code2 className="text-violet-400" />

                    <span className="text-lg font-bold">
                        Code<span className="text-violet-400">Collab</span>
                    </span>
                </Link>

                <p className="text-sm text-slate-500">
                    © {new Date().getFullYear()} CodeCollab.
                    Built for developers.
                </p>

                <a
                    href="https://github.com/Shalini-chaurasiya/CodeCollab-2.0"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub repository"
                >
                    <GitFork size={22} />
                </a>
            </div>
        </footer>
    );
}