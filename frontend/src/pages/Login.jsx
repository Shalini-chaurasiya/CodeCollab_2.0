import { useState } from "react";
import {
    Link,
    useNavigate,
    useSearchParams
} from "react-router-dom";

import { motion } from "framer-motion";

import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    GitFork,
    ArrowRight,
    LoaderCircle,
    AlertCircle
} from "lucide-react";

import AuthLayout from "../components/AuthLayout.jsx";
import GoogleButton from "../components/GoogleButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [searchParams, setSearchParams] = useSearchParams();

    const linkGoogle = searchParams.get("linkGoogle");
    const oauthError = new Map([
        ["oauth_failed", "Google sign-in failed. Please try again."],
        ["oauth_expired", "Google sign-in expired. Start again in this tab."],
        ["oauth_cancelled", "Google sign-in was cancelled."],
        ["unverified_email", "Choose a Google account with a verified email."],
        ["existing_account", "Please use your original sign-in method."]
    ]).get(searchParams.get("error"));

    const [formData, setFormData] = useState({
        email: "",
        password: ""
    });

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });

        setError("");

        if (searchParams.has("error")) {
            setSearchParams({}, { replace: true });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        if (!linkGoogle) setSearchParams({}, { replace: true });
        setLoading(true);

        try {
            await login(linkGoogle ? { ...formData, linkGoogle } : formData);

            navigate("/dashboard", { replace: true });

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to login. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout>

            {/* Heading */}
            <div className="mb-8">
                <h1 className="text-4xl font-bold">
                    Welcome back
                    <span className="text-violet-400">.</span>
                </h1>

                <p className="mt-3 text-slate-400">
                    Sign in to continue building amazing projects.
                </p>
            </div>

            {/* OAuth buttons */}
            <div className="grid grid-cols-2 gap-4">

                {/* Google OAuth */}
                <GoogleButton />

                {/* GitHub OAuth */}
                <button
                    type="button"
                    disabled
                    title="GitHub OAuth coming soon"
                    className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <GitFork size={21} />
                    GitHub
                </button>
            </div>

            <p className="mt-3 text-center text-xs text-slate-500">
                GitHub sign-in coming soon
            </p>

            {/* Divider */}
            <div className="my-7 flex items-center gap-4">
                <div className="h-px flex-1 bg-white/10" />

                <span className="text-sm text-slate-500">
                    or continue with email
                </span>

                <div className="h-px flex-1 bg-white/10" />
            </div>

            {linkGoogle && (
                <div className="mb-5 rounded-xl bg-violet-500/10 p-4 text-sm">
                    This email already has an account. Enter the same email and your
                    CodeCollab password to link Google for future sign-ins.{" "}
                    <Link className="underline" to="/login" replace>Sign in without linking</Link>
                </div>
            )}

            {/* Error message */}
            {(error || oauthError) && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    role="alert"
                    className="mb-5 flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
                >
                    <AlertCircle size={19} className="shrink-0" />
                    {error || oauthError}
                </motion.div>
            )}

            {/* Login form */}
            <form onSubmit={handleSubmit} className="space-y-5">

                {/* Email */}
                <div>
                    <label
                        htmlFor="email"
                        className="mb-2 block text-sm font-medium"
                    >
                        Email address
                    </label>

                    <div className="relative">
                        <Mail
                            size={19}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={handleChange}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-4 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                        />
                    </div>
                </div>

                {/* Password */}
                <div>
                    <div className="mb-2 flex items-center justify-between">

                        <label
                            htmlFor="password"
                            className="text-sm font-medium"
                        >
                            Password
                        </label>

                        <Link
                            to="/forgot-password"
                            className="text-sm text-violet-400 hover:text-violet-300"
                        >
                            Forgot password?
                        </Link>
                    </div>

                    <div className="relative">

                        <Lock
                            size={19}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            name="password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={formData.password}
                            onChange={handleChange}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-12 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                        />

                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={
                                showPassword
                                    ? "Hide password"
                                    : "Show password"
                            }
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                            {showPassword ? (
                                <EyeOff size={19} />
                            ) : (
                                <Eye size={19} />
                            )}
                        </button>
                    </div>
                </div>

                {/* Submit button */}
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-3.5 font-semibold shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {loading ? (
                        <>
                            <LoaderCircle
                                size={20}
                                className="animate-spin"
                            />
                            Signing in...
                        </>
                    ) : (
                        <>
                            {linkGoogle ? "Link Google and sign in" : "Sign In"}
                            <ArrowRight size={19} />
                        </>
                    )}
                </motion.button>
            </form>

            {/* Register link */}
            <p className="mt-8 text-center text-sm text-slate-400">
                Don't have an account?{" "}

                <Link
                    to="/register"
                    className="font-semibold text-violet-400 hover:text-violet-300"
                >
                    Create an account
                </Link>
            </p>
        </AuthLayout>
    );
}