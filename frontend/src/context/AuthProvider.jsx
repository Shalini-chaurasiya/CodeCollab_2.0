import { useState, useEffect, useRef } from "react";
import AuthContext from "./AuthContext";
import authService, { getSession } from "../services/authService.js";
export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const initialSession = useRef(null);

    useEffect(() => {
        let active = true;
        initialSession.current ??= getSession();
        initialSession.current
            .then(
                (data) => {
                    if (active) setUser(data.user);
                },
                () => {
                    if (active) setUser(null);
                },
            )
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const register = async (userData) => {
        const data = await authService.register(userData);

        setUser(data.user);

        return data;
    };

    const login = async (userData) => {
        const data = await authService.login(userData);

        setUser(data.user);

        return data;
    };

    const logout = async () => {
        await authService.logout();

        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                setUser,
                register,
                login,
                logout,
                isAuthenticated: Boolean(user),
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
