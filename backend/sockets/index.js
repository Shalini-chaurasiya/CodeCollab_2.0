import {connectInbox} from "../services/notificationService.js";
import { BOARD_PAGES } from "../config/board.js";
import BoardRoom from "../models/Room.js";
import videoSockets from "./videoSocket.js";
import { drainChat } from "../controllers/messageController.js";
import chatSockets from "./chatSocket.js";
import editorSockets from "./editorSocket.js";
import createSocketServer from "../config/socket.js";
import socketAuth, { socketToken, checkSession } from "../middleware/socketAuthMiddleware.js";
import roomSockets from "./roomSocket.js";

export default function attachSockets(server, app, redis, presenceOnly = false) {
    const io = createSocketServer(server);
    redis?.install(io);
    if(!presenceOnly) connectInbox(io);
    const rooms = roomSockets(io, redis);
    const video = presenceOnly ? null : videoSockets(io);
    if (redis) {
        io.on("workspace:end", rooms.end);
        io.on("workspace:refresh", rooms.refresh);
    }
    function notify(event, id) {
        if (redis?.ready()) io.serverSideEmit(event, String(id));
    }
    const chat = chatSockets(io, redis);
    app.locals.chatPublish = chat.publish;
    const editors = editorSockets(io);
    app.locals.workspaceSockets = {
        drain: () => Promise.all([editors.drain(), drainChat()]),
        end(id) {
            video?.end(String(id));
            notify("workspace:end", id);
            rooms.end(id);
        },
        boardInvite(id,name,recipients){
            for(const sid of io.sockets.adapter.rooms.get("workspace:"+id)||[]){
                const peer=io.sockets.sockets.get(sid);
                if(peer&&recipients.has(String(peer.data.user.id)))peer.emit("board:invite",{roomId:String(id),name});
            }
        },
        studio(id,topic) {
            io.local.to("workspace:"+id).emit("studio:changed",{roomId:String(id),topic});
        },
        tree(id, data) {
            io.local.to("workspace:" + id).emit("files:changed", { ...data, roomId:String(id) });
        },
        invalidate: editors.invalidate,
        refresh(id) {
            notify("workspace:refresh", id);
            return rooms.refresh(id);
        },
        preferences(id) { io.to("inbox:"+id).emit("preferences:changed"); },
        revokeUser(id) {
            io.in("inbox:"+id).disconnectSockets(true);
        },
        logout(token) {
            if (!token) return;
            for (const socket of io.sockets.sockets.values()) {
                if (socketToken(socket) === token) socket.disconnect(true);
            }
        },
    };
    io.use(socketAuth);
    io.on("connection", (socket) => {
        const channel = "inbox:"+socket.data.user.id;
        if ((io.sockets.adapter.rooms.get(channel)?.size ?? 0) >= 12) {
            socket.disconnect(true);
            return;
        }
        socket.join("inbox:"+socket.data.user.id);
        rooms.register(socket);
        socket.use(async ([event],next)=>{
            if (!String(event).startsWith("board:")) return next();
            const {roomId,user}=socket.data;
            if (!roomId || presenceOnly) return;
            try {
                const allowed=await BoardRoom.exists({_id:roomId,status:"active",blocked:{$ne:user.id},
                    $or:[{host:user.id},{participants:user.id}]});
                if (allowed && socket.connected && socket.data.roomId===roomId) next();
            } catch { /* Drop ephemeral previews if membership cannot be verified. */ }
        });
        let lastCursor=0,lastInk=0;
socket.on("board:live",async data=>{
 const roomId=socket.data.roomId,id=socket.data.user.id;
 if(presenceOnly||!roomId||data?.roomId!==roomId||!Number.isInteger(data.page)||data.page<1||data.page>BOARD_PAGES||Date.now()-lastInk<65)return;
 lastInk=Date.now();
 const message={page:data.page,id:socket.id,user:id,name:socket.data.user.name,roomId,open:data.open!==false};
 const emit=()=>socket.local.to("workspace:"+roomId).volatile.emit("board:live",message);
 if(!data.ink)return emit();
 const {points,color,width,type}=data.ink;
 if(!Array.isArray(points)||!points.length||points.length>160||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1200))||
 typeof color!=="string"||!/^#[a-f0-9]{6}$/i.test(color)||!Number.isInteger(width)||width<1||width>16||!["draw","highlight","laser"].includes(type))return;
 try{
 const room=await BoardRoom.findById(roomId).select("host participants coHosts viewers writers teaching status").lean();
 if(!room||room.status!=="active"||socket.data.roomId!==roomId)return;
 const has=key=>room[key]?.some(v=>String(v)===String(id));
 const host=String(room.host)===String(id);
 if(!host&&(!has("participants")||has("viewers")||(room.teaching&&!has("writers")&&!has("coHosts"))))return;
 message.ink={points,color,width,type};emit();
 }catch{/* Transient preview only. */}
});
        socket.on("board:cursor", data=>{
            const roomId=socket.data.roomId;
            if(!roomId||Date.now()-lastCursor<120||data?.roomId!==roomId ||
                ![data.x,data.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1200))return;
            lastCursor=Date.now();
            socket.local.to("workspace:"+roomId).volatile.emit("board:cursor",{roomId,x:data.x,y:data.y,name:socket.data.user.name,id:socket.id,
                page:Number.isInteger(data.page)&&data.page>=1&&data.page<=BOARD_PAGES?data.page:1,laser:data.laser===true});
        });
        video?.register(socket);
        if (!presenceOnly) chat.register(socket);
        if (presenceOnly) {
            const reject = (...args) => {
                const ack = args.at(-1);
                if (typeof ack === "function") ack({ success: false, code: "EDITOR_DISABLED" });
            };
            socket.on("editor:open", reject);
            socket.on("editor:update", reject);
        } else editors.register(socket);
        const timer = setTimeout(() => socket.disconnect(true), socket.data.expiresAt - Date.now());
        timer.unref();
        socket.once("disconnect", () => clearTimeout(timer));
        socket.on("error", () => socket.disconnect(true));
    });
    // Also detect removed users and JWT session-version changes during idle connections.
    const sweep = setInterval(() => {
        for (const socket of io.sockets.sockets.values()) {
            checkSession(socket)
                .then((ok) => {
                    if (!ok) socket.disconnect(true);
                })
                .catch(() => socket.disconnect(true));
        }
        rooms.refreshAll();
    }, 60000);
    sweep.unref();
    server.once("close", () => clearInterval(sweep));
    io.engine.on("connection_error", (err) => {
        if (err.code !== 4) console.warn("Socket handshake failed", err.code);
    });
    return io;
}
