import {
    BrowserRouter,
    Routes,
    Route,
    Link
} from "react-router-dom";

import { MotionConfig } from "framer-motion";
import Home from "./pages/Home";

function ComingSoon({ title }) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-5">
            <h1 className="text-4xl font-bold">{title}</h1>

            <p className="text-slate-400">
                Coming soon...
            </p>

            <Link to="/" className="text-violet-400">
                Back to Home
            </Link>
        </div>
    );
}

export default function App() {
    return (
        <MotionConfig reducedMotion="user">
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Home />} />

                    <Route
                        path="/login"
                        element={<ComingSoon title="Sign In" />}
                    />

                    <Route
                        path="/register"
                        element={<ComingSoon title="Create Account" />}
                    />
                </Routes>
            </BrowserRouter>
        </MotionConfig>
    );
}