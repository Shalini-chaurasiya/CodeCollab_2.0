import mongoose from "mongoose";
import {createHash} from "node:crypto";

export const fingerprint = token => createHash("sha256").update(token).digest("hex");
export default mongoose.model("Revocation",new mongoose.Schema({
    _id: String,
    expiresAt: { type: Date, required:true, expires:0 }
}));
