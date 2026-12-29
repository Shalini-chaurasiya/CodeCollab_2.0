import { useState } from "react";

import {
    Link,
    useParams
} from "react-router-dom";

import { motion } from "framer-motion";

import {
    Lock,
    Eye,
    EyeOff,
    ShieldCheck,
    ArrowRight,
    ArrowLeft,
    LoaderCircle,
    AlertCircle,
    CheckCircle,
    Check,
    X
} from "lucide-react";

import AuthLayout from "../components/AuthLayout.jsx";

import authService from "../services/authService.js";


export default function ResetPassword() {

    const { token } = useParams();

    const [password, setPassword] = useState("");

    const [confirmPassword, setConfirmPassword] =
        useState("");

    const [showPassword, setShowPassword] =
        useState(false);

    const [showConfirmPassword, setShowConfirmPassword] =
        useState(false);

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const [success, setSuccess] = useState(false);


    const passwordRules = [

        {
            label: "At least 8 characters",
            valid: password.length >= 8
        },

        {
            label: "One uppercase letter",
            valid: /[A-Z]/.test(password)
        },

        {
            label: "One lowercase letter",
            valid: /[a-z]/.test(password)
        },

        {
            label: "One number",
            valid: /[0-9]/.test(password)
        },

        {
            label: "One special character",
            valid: /[^A-Za-z0-9\s]/.test(password)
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


    const handleSubmit = async (e) => {

        e.preventDefault();

        setError("");


        if (!token || !/^[a-f0-9]{64}$/.test(token)) {

            setError("Invalid password reset link.");

            return;
        }


        if (password.length < 8) {

            setError(
                "Password must be at least 8 characters."
            );

            return;
        }


        if (new TextEncoder().encode(password).length > 72) {

            setError(
                "Password must not exceed 72 bytes."
            );

            return;
        }


        if (password !== confirmPassword) {

            setError("Passwords do not match.");

            return;
        }


        setLoading(true);

        try {

            await authService.resetPassword(
                token,
                password
            );

            setPassword("");
            setConfirmPassword("");
            setSuccess(true);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to reset password. Try again."
            );

        } finally {

            setLoading(false);
        }
    };


    return (

        <AuthLayout>

            {success ? (

                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center"
                >

                    <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-green-500/10">

                        <CheckCircle
                            size={42}
                            className="text-green-400"
                        />

                    </div>

                    <h1 className="text-3xl font-bold">

                        Password updated

                        <span className="text-violet-400">!</span>

                    </h1>

                    <p className="mt-4 leading-relaxed text-slate-400">

                        Your password has been reset successfully.
                        You can now sign in using your new password.

                    </p>

                    <Link
                        to="/login"
                        replace
                        reloadDocument
                        className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-3.5 font-semibold hover:brightness-110"
                    >

                        Sign In

                        <ArrowRight size={19} />

                    </Link>

                </motion.div>

            ) : (

                <>

                    <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">

                        <ShieldCheck
                            size={30}
                            className="text-violet-400"
                        />

                    </div>

                    <h1 className="text-4xl font-bold">

                        Reset password

                        <span className="text-violet-400">.</span>

                    </h1>

                    <p className="mb-7 mt-3 text-slate-400">

                        Create a new password to secure your
                        CodeCollab account.

                    </p>


                    {error && (

                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            role="alert"
                            className="mb-5 flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
                        >

                            <AlertCircle
                                size={19}
                                className="shrink-0"
                            />

                            {error}

                        </motion.div>

                    )}


                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5"
                    >

                        {/* New password */}

                        <div>

                            <label
                                htmlFor="password"
                                className="mb-2 block text-sm font-medium"
                            >

                                New password

                            </label>

                            <div className="relative">

                                <Lock
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                                />

                                <input
                                    id="password"
                                    type={
                                        showPassword
                                            ? "text"
                                            : "password"
                                    }
                                    autoComplete="new-password"
                                    placeholder="Enter new password"
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        setError("");
                                    }}
                                    required
                                    className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-12 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                                />

                                <button
                                    type="button"
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                    onClick={() =>
                                        setShowPassword(!showPassword)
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


                            {/* Password strength */}

                            {password && (

                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="mt-3"
                                >

                                    <div className="flex gap-1.5">

                                        {Array.from({
                                            length: 5
                                        }).map((_, i) => (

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
                                    autoComplete="new-password"
                                    placeholder="Confirm new password"
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        setError("");
                                    }}
                                    required
                                    className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-12 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                                />

                                <button
                                    type="button"
                                    aria-label={
                                        showConfirmPassword
                                            ? "Hide confirm password"
                                            : "Show confirm password"
                                    }
                                    onClick={() =>
                                        setShowConfirmPassword(
                                            !showConfirmPassword
                                        )
                                    }
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                >

                                    {showConfirmPassword ? (
                                        <EyeOff size={19} />
                                    ) : (
                                        <Eye size={19} />
                                    )}

                                </button>

                            </div>


                            {confirmPassword && (

                                <p
                                    className={`mt-2 text-xs ${
                                        password === confirmPassword
                                            ? "text-green-400"
                                            : "text-red-400"
                                    }`}
                                >

                                    {password === confirmPassword
                                        ? "Passwords match"
                                        : "Passwords do not match"}

                                </p>

                            )}

                        </div>


                        <motion.button
                            type="submit"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 py-3.5 font-semibold shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                        >

                            {loading ? (

                                <>

                                    <LoaderCircle
                                        size={20}
                                        className="animate-spin"
                                    />

                                    Resetting password...

                                </>

                            ) : (

                                <>

                                    Reset Password

                                    <ArrowRight size={19} />

                                </>

                            )}

                        </motion.button>

                    </form>


                    <div className="mt-7 text-center">

                        <Link
                            to="/forgot-password"
                            className="text-sm text-violet-400 hover:text-violet-300"
                        >

                            Link expired? Request a new one

                        </Link>

                    </div>


                    <Link
                        to="/login"
                        className="mt-5 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white"
                    >

                        <ArrowLeft size={17} />

                        Back to login

                    </Link>

                </>

            )}

        </AuthLayout>
    );
}