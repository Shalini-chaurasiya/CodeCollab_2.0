import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Code2, Menu, X, GitFork } from "lucide-react";

export default function Navbar() {
    const [open, setOpen] = useState(false);

    const links = [
        { name: "Features", href: "#features" },
        { name: "How It Works", href: "#how-it-works" },
        { name: "Tech Stack", href: "#tech-stack" }
    ];

    return (
        <motion.nav
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="sticky top-0 z-50 border-b border-white/10 bg-[#080b16]/85 backdrop-blur-xl"
        >
            <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">

                <Link to="/" className="flex items-center gap-2">
                    <div className="rounded-xl bg-violet-600 p-2">
                        <Code2 size={24} />
                    </div>

                    <span className="text-xl font-bold">
                        Code<span className="text-violet-400">Collab</span>
                    </span>
                </Link>

                <div className="hidden items-center gap-8 md:flex">
                    {links.map((link) => (
                        <a
                            key={link.name}
                            href={link.href}
                            className="text-sm text-slate-400 transition hover:text-white"
                        >
                            {link.name}
                        </a>
                    ))}
                </div>

                <div className="hidden items-center gap-5 md:flex">
                    <a
                        href="https://github.com/Shalini-chaurasiya/CodeCollab-2.0"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="GitHub repository"
                    >
                        <GitFork size={21} />
                    </a>

                    <Link to="/login">Sign In</Link>

                    <Link
                        to="/register"
                        className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold transition hover:bg-violet-500"
                    >
                        Get Started
                    </Link>
                </div>

                <button
                    className="md:hidden"
                    onClick={() => setOpen(!open)}
                    aria-label="Toggle navigation"
                    aria-expanded={open}
                >
                    {open ? <X /> : <Menu />}
                </button>
            </div>

            {open && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col gap-5 border-t border-white/10 p-6 md:hidden"
                >
                    {links.map((link) => (
                        <a
                            key={link.name}
                            href={link.href}
                            onClick={() => setOpen(false)}
                        >
                            {link.name}
                        </a>
                    ))}

                    <Link to="/login">Sign In</Link>

                    <Link
                        to="/register"
                        className="rounded-lg bg-violet-600 p-3 text-center"
                    >
                        Get Started
                    </Link>
                </motion.div>
            )}
        </motion.nav>
    );
}