import {mentions,safe} from "../services/notificationService.js";
import Room from "../models/Room.js";
import Message, { ChatCounter, ChatRead } from "../models/Message.js";

export function requireChat(ok, status = 400) {
    if (!ok) throw Object.assign(new Error("Chat request rejected"), { chatStatus: status });
}
const valid = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export async function authorize(room, user, active = false) {
    requireChat(valid(room));
    const data = await Room.findOne({ _id: room, blocked:{$ne:user}, $or: [{ host: user }, { participants: user }] })
        .select("name status host participants viewers coHosts blocked")
        .lean();
    requireChat(data, 403);
    requireChat(!active || data.status === "active", 409);
    return data;
}
const populate = [
    { path: "sender", select: "name avatar" },
    { path: "replyTo", select: "content deleted type" },
];
function present(m) {
    const {
        _id,
        room,
        sequence,
        sender,
        content,
        type,
        language,
        clientId,
        edited,
        deleted,
        createdAt,
        updatedAt,
        replyTo,
    } = m;
    return {
        _id,
        roomId: String(room),
        sequence,
        sender,
        content,
        type,
        language,
        clientId,
        edited,
        deleted,
        createdAt,
        updatedAt,
        version:m.__v, reactions:m.reactions||[], pinned:!!m.pinned,
        replyTo: replyTo && {
            _id: replyTo._id,
            deleted: replyTo.deleted,
            content: replyTo.content.slice(0, 120),
        },
    };
}

export async function history(room, user, query) {
    await authorize(room, user);
    const { before, q = "" } = query;
    requireChat(typeof q === "string" && q.length <= 100);
    const filter = { room };
    if(query.pinned==="1"){filter.pinned=true;filter.deleted=false;}
    if (before !== undefined) {
        requireChat(typeof before === "string" && /^\d{1,15}$/.test(before));
        filter.sequence = { $lt: Number(before) };
    }
    if (q.trim()) {
        filter.deleted = false;
        filter.content = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }
    const state = await ChatRead.findOne({ room, user }).lean();
    const unread = await Message.countDocuments({
        room,
        sender: { $ne: user },
        deleted: false,
        sequence: { $gt: state?.through || 0 },
    });
    if (query.count === "1") return { unread };
    const rows = await Message.find(filter)
        .sort({ sequence: -1 })
        .limit(31)
        .populate(populate)
        .lean();
    return {
        unread,
        before: rows.length > 30 ? rows[29].sequence : null,
        messages: rows.slice(0, 30).reverse().map(present),
    };
}

function content(value, type) {
    requireChat(
        typeof value === "string" &&
            value.trim() &&
            value.length <= (type === "code" ? 16000 : 2000),
    );
    return value;
}
// The primary accepts both HTTP and socket writes. Serialize per room so
// a read cursor cannot advance past an earlier send still being persisted.
const queues = new Map();
export function change(action, room, user, input, publish) {
    requireChat(valid(room));
    const prior = queues.get(room) || Promise.resolve();
    const task = prior.catch(() => {}).then(() => applyChange(action, room, user, input, publish));
    queues.set(room, task);
    return task.finally(() => {
        if (queues.get(room) === task) queues.delete(room);
    });
}

export function drainChat() {
    return Promise.allSettled([...queues.values()]);
}

async function applyChange(action, room, user, input, publish) {
    const members = await authorize(room, user, action !== "read");
    requireChat(action==="read" || !members.viewers?.some(v=>String(v)===String(user)),403);
    const { id, clientId, type = "text", language = "plaintext", replyTo } = input;
    let message, event;
    if(action==="reaction" || action==="pin"){
        requireChat(valid(id));
        message=await Message.findOne({_id:id,room,deleted:false});
        requireChat(message,404);
        if(action==="pin"){
            requireChat(String(members.host)===String(user)||members.coHosts?.some(v=>String(v)===String(user)),403);
            message.pinned=!message.pinned;
        }else{
            const emoji=input.content;
            requireChat(["👍","❤️","😂","🚀","🎉"].includes(emoji));
            const index=message.reactions.findIndex(r=>r.user===String(user)&&r.emoji===emoji);
            if(index===-1)message.reactions.push({user:String(user),emoji});
            else message.reactions.splice(index,1);
        }
        await message.save();
        event="message_updated";
    }else if (action === "send") {
        requireChat(typeof clientId === "string" && /^[\w-]{1,80}$/.test(clientId));
        requireChat(["text", "code"].includes(type));
        requireChat(typeof language === "string" && /^[a-zA-Z0-9_+#.-]{1,30}$/.test(language));
        const body = content(input.content, type);
        const key = { room, sender: user, clientId };
        message = await Message.findOne(key);
        if (!message) {
            if (replyTo != null)
                requireChat(valid(replyTo) && (await Message.exists({ room, _id: replyTo })));
            const counter = await ChatCounter.findOneAndUpdate(
                { _id: room },
                { $inc: { next: 1 } },
                { upsert: true, returnDocument: "after" },
            );
            try {
                message = await Message.create({
                    ...key,
                    sequence: counter.next,
                    content: body,
                    type,
                    language: type === "code" ? language : undefined,
                    replyTo,
                });
                event = "message";
                if(type==="text") await safe(mentions(members,user,body,message._id));
            } catch (error) {
                if (error.code !== 11000) throw error;
                message = await Message.findOne(key);
                if (!message) throw error;
            }
        }
    } else {
        requireChat(valid(id));
        if (action === "read") {
            const target = await Message.findOne({ room, _id: id }).select("sequence").lean();
            requireChat(target, 404);
            const key = { room, user };
            const update = { $max: { through: target.sequence } };
            try {
                await ChatRead.updateOne(key, update, { upsert: true });
            } catch (error) {
                if (error.code !== 11000) throw error;
                await ChatRead.updateOne(key, update);
            }
            publish(
                "read",
                { roomId: room, userId: String(user), through: target.sequence },
                members,
            );
            return {};
        }
        message = await Message.findOne({ room, _id: id, sender: user, deleted: false });
        requireChat(message, 403);
        if (action === "edit") {
            message.content = content(input.content, message.type);
            message.edited = true;
            event = "message_updated";
        } else {
            requireChat(action === "delete");
            message.deleted = true;
            message.pinned=false;message.reactions=[];
            message.content = "";
            event = "message_deleted";
        }
        await message.save();
    }
    await message.populate(populate);
    const result = present(message.toObject());
    if (event) publish(event, result, members);
    return { message: result };
}
