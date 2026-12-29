import { useState } from "react";
import { Outlet } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import Sidebar from "../components/dashboard/Sidebar.jsx";

import DashboardNavbar from "../components/dashboard/DashboardNavbar.jsx";

export default function DashboardLayout() {

    const [sidebarOpen, setSidebarOpen] = useState(false);

    return (
        <div className="min-h-screen bg-[#080b16] text-white">

            {/* Desktop sidebar */}

            <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
                <Sidebar />
            </div>

            {/* Mobile sidebar */}

            <AnimatePresence>
                {sidebarOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden">

                        <motion.button
                            aria-label="Close sidebar"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSidebarOpen(false)}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />

                        <motion.div
                            initial={{ x: -260 }}
                            animate={{ x: 0 }}
                            exit={{ x: -260 }}
                            transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 30
                            }}
                            className="absolute inset-y-0 left-0"
                        >
                            <Sidebar
                                onClose={() => setSidebarOpen(false)}
                            />
                        </motion.div>

                    </div>
                )}
            </AnimatePresence>

            {/* Main workspace */}

            <div className="min-w-0 lg:ml-64">

                <DashboardNavbar
                    onMenuClick={() => setSidebarOpen(true)}
                />

                <main className="mx-auto max-w-[1600px] p-4 md:p-8">
                    <Outlet />
                </main>

            </div>

        </div>
    );
}