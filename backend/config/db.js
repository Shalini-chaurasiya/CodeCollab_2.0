import mongoose from "mongoose";

export default async function connectDB() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required");
    }

    try {
        await mongoose.connect(process.env.MONGO_URI);
    } catch (error) {
        throw new Error(`MongoDB connection failed (${error.code || error.name}). Check MONGO_URI and database availability.`, {cause:error});
    }
}
