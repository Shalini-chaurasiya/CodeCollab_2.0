import Invitations from "./pages/Invitations";
import Activity from "./pages/Activity";
import {NotificationCenter} from "./components/Inbox";
import SocketProvider from "./context/SocketContext";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useSearchParams
} from "react-router-dom";

import { MotionConfig } from "framer-motion";

import {
    LoaderCircle,
    Construction
} from "lucide-react";

import {
    AuthProvider,
    useAuth
} from "./context/AuthContext.jsx";

import { getAuthRedirect } from "./utils/authRedirect.js";

import ProtectedRoute from "./components/ProtectedRoute.jsx";

import DashboardLayout from "./layouts/DashboardLayout.jsx";


// Public Pages

import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";


// Dashboard

import Dashboard from "./pages/Dashboard.jsx";


// Project Management

import Projects from "./pages/Projects.jsx";
import SharedProjects from "./pages/SharedProjects.jsx";
import ProjectDetails from "./pages/ProjectDetails.jsx";


// Room Management

import Rooms from "./pages/Rooms.jsx";
import PublicRooms from "./pages/PublicRooms.jsx";
import RoomDetails from "./pages/RoomDetails.jsx";
import JoinRoom from "./pages/JoinRoom.jsx";


// Collaborative Coding Workspace

import Workspace from "./pages/Workspace.jsx";


// Public Route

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


// Temporary Page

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


// Main Application

export default function App() {

    return (
        <MotionConfig reducedMotion="user">

            <BrowserRouter>

                <AuthProvider>
                    <SocketProvider>

                        <Routes>

                            {/* Public Pages */}

                            <Route
                                path="/"
                                element={<Home />}
                            />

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


                            {/* Room Invitation Link */}

                            <Route
                                path="/join/:roomCode"
                                element={<JoinRoom />}
                            />


                            {/* Full Screen Protected Workspace */}

                            <Route
                                path="/dashboard/rooms/:roomId/workspace"
                                element={
                                    <ProtectedRoute>
                                        <Workspace />
                                    </ProtectedRoute>
                                }
                            />

                            {/* Protected Dashboard */}

                            <Route
                                path="/dashboard"
                                element={
                                    <ProtectedRoute>
                                        <DashboardLayout />
                                    </ProtectedRoute>
                                }
                            >

                                {/* Dashboard Home */}

                                <Route
                                    index
                                    element={<Dashboard />}
                                />


                                {/* Project Management */}

                                <Route
                                    path="projects"
                                    element={<Projects />}
                                />

                                <Route
                                    path="projects/:projectId"
                                    element={<ProjectDetails />}
                                />

                                <Route
                                    path="shared"
                                    element={<SharedProjects />}
                                />


                                {/* Room Management */}

                                <Route
                                    path="rooms"
                                    element={<Rooms />}
                                />

                                <Route
                                    path="rooms/:roomId"
                                    element={<RoomDetails />}
                                />

                                <Route
                                    path="public-rooms"
                                    element={<PublicRooms />}
                                />

                                <Route
                                    path="invitations"
                                    element={
                                        <Invitations />
                                    }
                                />


                                <Route path="notifications" element={<NotificationCenter />} />
                                {/* Account Pages */}

                                <Route
                                    path="activity"
                                    element={
                                        <Activity />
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


                            {/* Unknown Routes */}

                            <Route
                                path="*"
                                element={<Navigate to="/" replace />}
                            />

                        </Routes>

                    </SocketProvider>
                </AuthProvider>

            </BrowserRouter>

        </MotionConfig>
    );
}