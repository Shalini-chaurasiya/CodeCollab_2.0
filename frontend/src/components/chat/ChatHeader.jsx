import { Search, X } from "lucide-react";
import { Tool } from "../workspace/Tools";

export default function ChatHeader({ chat, close }) {
    return (
        <>
            <div className="strip">
                <strong>Room chat</strong>
                <Tool icon={X} label="Close chat" onClick={close} />
            </div>
            <label className="chat-search">
                <Search size={15} />
                <input
                    type="search"
                    placeholder="Search this room"
                    maxLength={100}
                    value={chat.query}
                    onChange={(e) => chat.search(e.target.value)}
                />
            </label>
        </>
    );
}
