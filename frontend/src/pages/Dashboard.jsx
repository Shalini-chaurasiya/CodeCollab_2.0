import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useNavigate } from "react-router-dom";
import { LogOut, Code2 } from "lucide-react";

export default function Dashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogout = async () => {
        setLoading(true);
        setError("");

        try {
            await logout();

            navigate("/login", { replace: true });
        } catch {
            setError("Logout failed. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#080b16] p-8 text-white">

            <div className="flex items-center justify-between">

                <div className="flex items-center gap-3">
                    <Code2 className="text-violet-400" />

                    <h1 className="text-2xl font-bold">
                        CodeCollab
                    </h1>
                </div>

                <button
                    onClick={handleLogout}
                    disabled={loading}
                    className="flex items-center gap-2 rounded-lg bg-red-500/10 px-5 py-3 text-red-400 disabled:opacity-50"
                >
                    <LogOut size={18} />
                    {loading ? "Logging out..." : "Logout"}
                </button>
            </div>

            {error && (
                <p role="alert" className="mt-5 text-red-400">
                    {error}
                </p>
            )}

            <div className="mt-20 text-center">
                <h2 className="text-4xl font-bold">
                    Welcome, {user?.name}!
                </h2>

                <p className="mt-4 text-slate-400">
                    You have successfully logged into CodeCollab.
                </p>

                <p className="mt-2 text-violet-400">
                    {user?.email}
                </p>
            </div>
        </div>
    );
}