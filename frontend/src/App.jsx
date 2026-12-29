import {
    BrowserRouter,
    Routes,
    Route,
    Link,
    Navigate
} from "react-router-dom";

import { MotionConfig } from "framer-motion";

import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";

import {
    AuthProvider,
    useAuth
} from "./context/AuthContext.jsx";

import ProtectedRoute from "./components/ProtectedRoute.jsx";

function PublicRoute({ children }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <p className="text-violet-400">Loading...</p>
            </div>
        );
    }

    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
}

export default function App() {
    return (
        <MotionConfig reducedMotion="user">
            <BrowserRouter>
                <AuthProvider>
                    <Routes>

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
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <Dashboard />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/forgot-password"
                            element={
                                <div className="flex min-h-screen flex-col items-center justify-center gap-5">
                                    <h1 className="text-3xl font-bold">
                                        Forgot Password
                                    </h1>

                                    <p className="text-slate-400">
                                        Coming soon...
                                    </p>

                                    <Link
                                        to="/login"
                                        className="text-violet-400"
                                    >
                                        Back to Login
                                    </Link>
                                </div>
                            }
                        />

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