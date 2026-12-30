import { createContext, useContext } from "react";

export const SocketContext = createContext(null);
export default function useSocket() {
    return useContext(SocketContext);
}
