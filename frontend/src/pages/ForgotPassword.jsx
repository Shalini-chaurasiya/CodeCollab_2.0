import { useState } from "react";

import { Link } from "react-router-dom";

import { motion } from "framer-motion";

import {
    Mail,
    KeyRound,
    ArrowLeft,
    ArrowRight,
    LoaderCircle,
    AlertCircle,
    MailCheck
} from "lucide-react";

import AuthLayout from "../components/AuthLayout.jsx";

import authService from "../services/authService.js";


export default function ForgotPassword() {

    const [email, setEmail] = useState("");

    const [loading, setLoading] = useState(false);

    const [error, setError] = useState("");

    const [success, setSuccess] = useState(false);


    const handleSubmit = async (e) => {

        e.preventDefault();

        setError("");
        setLoading(true);

        try {

            await authService.forgotPassword(
                email.trim()
            );

            setSuccess(true);

        } catch (error) {

            setError(
                error.response?.data?.message ||
                "Unable to send reset link. Try again."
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

                        <MailCheck
                            size={38}
                            className="text-green-400"
                        />

                    </div>

                    <h1 className="text-3xl font-bold">
                        Check your email
                        <span className="text-violet-400">.</span>
                    </h1>

                    <p className="mt-4 leading-relaxed text-slate-400">

                        If an eligible account exists, a password
                        reset link will be sent to

                        <span className="mt-2 block break-all font-medium text-white">
                            {email}
                        </span>

                    </p>

                    <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-slate-400">

                        Check your inbox and spam folder.
                        The email includes the link expiration time.

                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setSuccess(false);
                            setError("");
                        }}
                        className="mt-6 text-sm text-violet-400 hover:text-violet-300"
                    >
                        Try another email or resend
                    </button>

                    <Link
                        to="/login"
                        className="mt-8 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white"
                    >

                        <ArrowLeft size={17} />

                        Back to login

                    </Link>

                </motion.div>

            ) : (

                <>

                    <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10">

                        <KeyRound
                            size={30}
                            className="text-violet-400"
                        />

                    </div>

                    <h1 className="text-4xl font-bold">

                        Forgot password

                        <span className="text-violet-400">?</span>

                    </h1>

                    <p className="mb-8 mt-3 leading-relaxed text-slate-400">

                        Enter your registered email address and
                        we'll send you a link to reset your password.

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
                        className="space-y-6"
                    >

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
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        setError("");
                                    }}
                                    required
                                    className="w-full rounded-xl border border-white/10 bg-[#111525] py-3.5 pl-12 pr-4 outline-none transition placeholder:text-slate-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                                />

                            </div>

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

                                    Sending reset link...

                                </>

                            ) : (

                                <>

                                    Send Reset Link

                                    <ArrowRight size={19} />

                                </>

                            )}

                        </motion.button>

                    </form>


                    <Link
                        to="/login"
                        className="mt-8 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-violet-400"
                    >

                        <ArrowLeft size={17} />

                        Back to login

                    </Link>

                </>

            )}

        </AuthLayout>
    );
}