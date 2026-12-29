import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useSearchParams
} from "react-router-dom";

import { MotionConfig } from "framer-motion";
import { LoaderCircle, Construction } from "lucide-react";

import {
    AuthProvider,
    useAuth
} from "./context/AuthContext.jsx";

import { getAuthRedirect } from "./utils/authRedirect.js";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";

import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import JoinRoom from "./pages/JoinRoom.jsx";

function PublicRoute({ children }) {
    const { user, loading } = useAuth();
    const [searchParams] = useSearchParams();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#080b16]">
                <LoaderCircle
                    size={36}
                    className="animate-spin text-violet-400"
                />
            </div>
        );
    }

    if (user) {
        return (
            <Navigate
                to={getAuthRedirect(searchParams)}
                replace
            />
        );
    }

    return children;
}

function ComingSoon({ title }) {
    return (
        <div className="flex min-h-[65vh] flex-col items-center justify-center text-center">
            <div className="mb-6 rounded-2xl bg-violet-500/10 p-6">
                <Construction
                    size={42}
                    className="text-violet-400"
                />
            </div>

            <h1 className="text-3xl font-bold">
                {title}
            </h1>

            <p className="mt-3 text-slate-400">
                This feature is currently under development.
            </p>
        </div>
    );
}

export default function App() {
    return (
        <MotionConfig reducedMotion="user">
            <BrowserRouter>
                <AuthProvider>
                    <Routes>

                        {/* Public pages */}

                        <Route path="/" element={<Home />} />

                        <Route
                            path="/login"
                            element={
                                <PublicRoute>
                                    <Login />
                                </PublicRoute>
                            }
                        />

                        <Route
                            path="/register"
                            element={
                                <PublicRoute>
                                    <Register />
                                </PublicRoute>
                            }
                        />

                        <Route
                            path="/forgot-password"
                            element={<ForgotPassword />}
                        />

                        <Route
                            path="/reset-password/:token"
                            element={<ResetPassword />}
                        />

                        {/* Invitation links */}

                        <Route
                            path="/join/:roomCode"
                            element={<JoinRoom />}
                        />

                        {/* Protected workspace */}

                        <Route
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <DashboardLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route
                                index
                                element={<Dashboard />}
                            />

                            <Route
                                path="projects"
                                element={
                                    <ComingSoon title="My Projects" />
                                }
                            />

                            <Route
                                path="shared"
                                element={
                                    <ComingSoon title="Shared Projects" />
                                }
                            />

                            <Route
                                path="rooms"
                                element={
                                    <ComingSoon title="My Rooms" />
                                }
                            />

                            <Route
                                path="public-rooms"
                                element={
                                    <ComingSoon title="Public Rooms" />
                                }
                            />

                            <Route
                                path="invitations"
                                element={
                                    <ComingSoon title="My Invitations" />
                                }
                            />

                            <Route
                                path="activity"
                                element={
                                    <ComingSoon title="Recent Activity" />
                                }
                            />

                            <Route
                                path="profile"
                                element={
                                    <ComingSoon title="My Profile" />
                                }
                            />

                            <Route
                                path="settings"
                                element={
                                    <ComingSoon title="Settings" />
                                }
                            />
                        </Route>

                        {/* Unknown paths */}

                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />

                    </Routes>
                </AuthProvider>
            </BrowserRouter>
        </MotionConfig>
    );
}