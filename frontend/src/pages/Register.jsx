import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

import {
    User,
    Mail,
    Lock,
    Eye,
    EyeOff,
    GitFork,
    ArrowRight,
    LoaderCircle,
    AlertCircle,
    Check,
    X
} from "lucide-react";

import AuthLayout from "../components/AuthLayout.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Register() {
    const navigate = useNavigate();
    const { register } = useAuth();

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    const [showPassword, setShowPassword] = useState(false);

    const [showConfirmPassword, setShowConfirmPassword] =
        useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const passwordRules = [
        {
            label: "At least 8 characters",
            valid: formData.password.length >= 8
        },
        {
            label: "One uppercase letter",
            valid: /[A-Z]/.test(formData.password)
        },
        {
            label: "One lowercase letter",
            valid: /[a-z]/.test(formData.password)
        },
        {
            label: "One number",
            valid: /[0-9]/.test(formData.password)
        },
        {
            label: "One special character",
            valid: /[^A-Za-z0-9\s]/.test(formData.password)
        }
    ];

    const strength = passwordRules.filter(
        (rule) => rule.valid
    ).length;

    const strengthColor =
        strength <= 2
            ? "bg-red-500"
            : strength <= 4
            ? "bg-yellow-500"
            : "bg-green-500";

    const strengthLabel =
        strength <= 2
            ? "Weak"
            : strength <= 4
            ? "Medium"
            : "Strong";

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });

        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");

        if (!formData.name.trim()) {
            setError("Please enter your name.");
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (formData.password.length < 8) {
            setError("Password must be at least 8 characters.");
            return;
        }

        if (
            new TextEncoder().encode(formData.password).length > 72
        ) {
            setError("Password must not exceed 72 bytes.");
            return;
        }

        setLoading(true);

        try {
            await register({
                name: formData.name.trim(),
                email: formData.email.trim(),
                password: formData.password
            });

            navigate("/dashboard", { replace: true });

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Registration failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout>

            {/* Heading */}
            <div className="mb-7">
                <h1 className="text-4xl font-bold">
                    Create an account
                    <span className="text-violet-400">.</span>
                </h1>

                <p className="mt-3 text-slate-400">
                    Start your collaborative coding journey today.
                </p>
            </div>

            {/* Social signup */}
            <div className="grid grid-cols-2 gap-4">

                <button
                    type="button"
                    disabled
                    title="Google OAuth coming soon"
                    className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 py-3 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <span className="text-xl font-bold text-blue-400">
                        G
                    </span>
                    Google
                </button>

                <button
                    type="button"
                    disabled
                    title="GitHub OAuth coming soon"
                    className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 py-3 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <GitFork size={21} />
                    GitHub
                </button>
            </div>

            <p className="mt-3 text-center text-xs text-slate-500">
                Social signup coming soon
            </p>

            {/* Divider */}
            <div className="my-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-white/10" />

                <span className="text-sm text-slate-500">
                    or register with email
                </span>

                <div className="h-px flex-1 bg-white/10" />
            </div>

            {/* Error */}
            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    role="alert"
                    className="mb-5 flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
                >
                    <AlertCircle size={19} />
                    {error}
                </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">

                {/* Full name */}
                <div>
                    <label
                        htmlFor="name"
                        className="mb-2 block text-sm font-medium"
                    >
                        Full name
                    </label>

                    <div className="relative">
                        <User
                            size={19}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="name"
                            type="text"
                            name="name"
                            autoComplete="name"
                            placeholder="Enter your name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-4 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                        />
                    </div>
                </div>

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
                    <label
                        htmlFor="password"
                        className="mb-2 block text-sm font-medium"
                    >
                        Password
                    </label>

                    <div className="relative">
                        <Lock
                            size={19}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            name="password"
                            autoComplete="new-password"
                            placeholder="Create a strong password"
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
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                        >
                            {showPassword ? (
                                <EyeOff size={19} />
                            ) : (
                                <Eye size={19} />
                            )}
                        </button>
                    </div>

                    {/* Password strength */}
                    {formData.password && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="mt-3"
                        >
                            <div className="flex gap-1.5">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                                            i < strength
                                                ? strengthColor
                                                : "bg-white/10"
                                        }`}
                                    />
                                ))}
                            </div>

                            <p className="mt-2 text-xs text-slate-400">
                                Password strength: {strengthLabel}
                            </p>

                            <div className="mt-3 grid grid-cols-2 gap-2">
                                {passwordRules.map((rule) => (
                                    <div
                                        key={rule.label}
                                        className={`flex items-center gap-1.5 text-xs ${
                                            rule.valid
                                                ? "text-green-400"
                                                : "text-slate-500"
                                        }`}
                                    >
                                        {rule.valid ? (
                                            <Check size={13} />
                                        ) : (
                                            <X size={13} />
                                        )}

                                        {rule.label}
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </div>

                {/* Confirm password */}
                <div>
                    <label
                        htmlFor="confirmPassword"
                        className="mb-2 block text-sm font-medium"
                    >
                        Confirm password
                    </label>

                    <div className="relative">
                        <Lock
                            size={19}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            id="confirmPassword"
                            type={
                                showConfirmPassword
                                    ? "text"
                                    : "password"
                            }
                            name="confirmPassword"
                            autoComplete="new-password"
                            placeholder="Confirm your password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            required
                            className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-12 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                        />

                        <button
                            type="button"
                            onClick={() =>
                                setShowConfirmPassword(!showConfirmPassword)
                            }
                            aria-label={
                                showConfirmPassword
                                    ? "Hide confirm password"
                                    : "Show confirm password"
                            }
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                        >
                            {showConfirmPassword ? (
                                <EyeOff size={19} />
                            ) : (
                                <Eye size={19} />
                            )}
                        </button>
                    </div>

                    {formData.confirmPassword && (
                        <p
                            className={`mt-2 text-xs ${
                                formData.password ===
                                formData.confirmPassword
                                    ? "text-green-400"
                                    : "text-red-400"
                            }`}
                        >
                            {formData.password ===
                            formData.confirmPassword
                                ? "Passwords match"
                                : "Passwords do not match"}
                        </p>
                    )}
                </div>

                {/* Submit button */}
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={loading}
                    className="mt-2 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-3.5 font-semibold shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {loading ? (
                        <>
                            <LoaderCircle
                                size={20}
                                className="animate-spin"
                            />
                            Creating account...
                        </>
                    ) : (
                        <>
                            Create Account
                            <ArrowRight size={19} />
                        </>
                    )}
                </motion.button>
            </form>

            <p className="mt-7 text-center text-sm text-slate-400">
                Already have an account?{" "}

                <Link
                    to="/login"
                    className="font-semibold text-violet-400 hover:text-violet-300"
                >
                    Sign in
                </Link>
            </p>
        </AuthLayout>
    );
}