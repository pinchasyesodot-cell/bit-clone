import { model, Schema } from "mongoose";
import type { User } from "../interfaces/userType.js";

export const userSchema = new Schema<User>(
    {
        userId: {
            type: String,
            required: true,
            unique: true,
            match: /^\d{9}$/,
        },
        userName: { type: String, required: true, trim: true },
        password: { type: String, required: true, select: false },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret: Record<string, unknown>) => {
                delete ret.__v;
                delete ret.updatedAt;
                delete ret.password;
                delete ret._id;
                return ret;
            },
        },
    }
);

// Serves the search's sort by name. Finding the names does not use it: a case-insensitive "contains" regex scans every user.
userSchema.index({ userName: 1 });

export const userModel = model<User>("User", userSchema);
