import { lazy, Suspense } from "react";
const Invitations = lazy(() => import("./pages/Invitations"));
const Activity = lazy(() => import("./pages/Activity"));
const NotificationCenter = lazy(() => import("./components/Inbox").then(m => ({ default: m.NotificationCenter })));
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
    LoaderCircle
} from "lucide-react";

import { AuthProvider } from "./context/AuthProvider.jsx";
import { useAuth } from "./context/AuthContext.jsx";

import { getAuthRedirect } from "./utils/authRedirect.js";

import ProtectedRoute from "./components/ProtectedRoute.jsx";

const DashboardLayout = lazy(() => import("./layouts/DashboardLayout.jsx"));


// Public Pages

import Home from "./pages/Home.jsx";
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword.jsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.jsx"));


// Dashboard

const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));


// Project Management

const Projects = lazy(() => import("./pages/Projects.jsx"));
const SharedProjects = lazy(() => import("./pages/SharedProjects.jsx"));
const ProjectDetails = lazy(() => import("./pages/ProjectDetails.jsx"));


// Room Management

const Rooms = lazy(() => import("./pages/Rooms.jsx"));
const PublicRooms = lazy(() => import("./pages/PublicRooms.jsx"));
const RoomDetails = lazy(() => import("./pages/RoomDetails.jsx"));
const JoinRoom = lazy(() => import("./pages/JoinRoom.jsx"));


// Collaborative Coding Workspace

const Workspace = lazy(() => import("./pages/Workspace.jsx"));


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


const AccountSettings = lazy(() => import("./pages/Settings"));
const Profile = lazy(() => import("./pages/Profile"));


// Main Application

export default function App() {

    return (
        <MotionConfig reducedMotion="user">

            <BrowserRouter>

                <AuthProvider>
                    <SocketProvider>

                        <Suspense fallback={<div role="status" className="grid min-h-screen place-items-center bg-[#080b16] text-white">Loading?</div>}>
                        <Routes>

                            <Route path="/u/:username" element={<Profile />} />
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
                                        <Profile />
                                    }
                                />

                                <Route
                                    path="settings"
                                    element={
                                        <AccountSettings />
                                    }
                                />

                            </Route>


                            {/* Unknown Routes */}

                            <Route
                                path="*"
                                element={<Navigate to="/" replace />}
                            />

                        </Routes>
                        </Suspense>

                    </SocketProvider>
                </AuthProvider>

            </BrowserRouter>

        </MotionConfig>
    );
}