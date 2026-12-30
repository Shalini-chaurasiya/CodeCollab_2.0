import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const schema = new Schema(
    {
        room: ref("Room"),
        sender: ref("User"),
        sequence: { type: Number, required: true },
        clientId: { type: String, required: true, maxlength: 80 },
        type: { type: String, enum: ["text", "code"], required: true },
        content: {
            type: String,
            required() {
                return !this.deleted;
            },
            validate(value) {
                return (
                    this.deleted ||
                    (Boolean(value.trim()) && value.length <= (this.type === "code" ? 16000 : 2000))
                );
            },
        },
        language: { type: String, maxlength: 30 },
        reactions:[{_id:false,emoji:String,user:String}],
        pinned:{type:Boolean,default:false},
        replyTo: { type: Schema.Types.ObjectId, ref: "Message" },
        edited: { type: Boolean, default: false },
        deleted: { type: Boolean, default: false },
    },
    { timestamps: true, optimisticConcurrency: true },
);
schema.index({ room: 1, sequence: -1 }, { unique: true });
schema.index({ room: 1, sender: 1, clientId: 1 }, { unique: true });
const read = new Schema({ room: ref("Room"), user: ref("User"), through: Number });
read.index({ room: 1, user: 1 }, { unique: true });
export const ChatRead = model("ChatRead", read);
export const ChatCounter = model(
    "ChatCounter",
    new Schema({ _id: Schema.Types.ObjectId, next: Number }),
);
export default model("Message", schema);
