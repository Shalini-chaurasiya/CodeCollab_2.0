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
    ArrowRight,
    LoaderCircle,
    AlertCircle
} from "lucide-react";

import AuthLayout from "../components/AuthLayout.jsx";
import SocialButtons from "../components/SocialButtons.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [searchParams, setSearchParams] = useSearchParams();

    const linkId = searchParams.get("linkId");
    const provider = searchParams.get("provider");
    const providerName = provider === "github" ? "GitHub" : "Google";
    const oauthError = new Map([
        ["github_unavailable", "GitHub sign-in is unavailable. Use Google or your email and password."],
        ["email_access", "GitHub could not share your email. Check email access for CodeCollab on GitHub."],
        ["oauth_exchange", `Could not complete authorization with ${providerName}. Restart sign-in or check the server credentials.`],
        ["oauth_failed", `${providerName} sign-in failed. Please try again.`],
        ["oauth_expired", `${providerName} sign-in expired. Start again in this tab.`],
        ["oauth_cancelled", `${providerName} sign-in was cancelled.`],
        ["unverified_email", `Choose a ${providerName} account with a verified email.`],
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
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete("error");
            setSearchParams(nextParams, { replace: true });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        if (!linkId) setSearchParams({}, { replace: true });
        setLoading(true);

        try {
            await login(linkId ? { ...formData, linkId, provider } : formData);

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
            {!linkId && <SocialButtons />}

            {/* Divider */}
            <div className="my-7 flex items-center gap-4">
                <div className="h-px flex-1 bg-white/10" />

                <span className="text-sm text-slate-500">
                    or continue with email
                </span>

                <div className="h-px flex-1 bg-white/10" />
            </div>

            {linkId && (
                <div className="mb-5 rounded-xl bg-violet-500/10 p-4 text-sm">
                    This email already has an account. Enter the same email and your
                    CodeCollab password to link {providerName} for future sign-ins.{" "}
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
                            {linkId ? `Link ${providerName} and sign in` : "Sign In"}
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