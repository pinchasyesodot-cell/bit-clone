import type { PublicUser, User, UserWithoutPassword } from "../interfaces/userType.js";
import { userModel } from "../models/User.js";

const EXCLUDED_FIELDS = "-_id -__v -updatedAt -createdAt";

// One select() call: Mongoose ignores a later select("+password") once the projection excludes fields.
const findByUserId = (userId: string, projection = EXCLUDED_FIELDS) =>
    userModel.findOne({ userId }).lean().select(projection);

export class UserRepository {
    static createUser = async (user: User): Promise<UserWithoutPassword> => {
        const newUser = new userModel(user);
        return (await newUser.save()).toJSON();
    };

    static getUserByUserId = async (userId: string): Promise<UserWithoutPassword | null> => {
        return await findByUserId(userId).exec();
    };

    static getUserLogin = async (userId: string): Promise<User | null> => {
        return await findByUserId(userId, `${EXCLUDED_FIELDS} +password`).exec();
    };

    // By name (anywhere in it, any case) or by the start of the ID, and/or by a list of IDs; never the user themself.
    static search = async (
        excludeUserId: string,
        filter: { text?: string; ids?: string[] },
        limit: number
    ): Promise<PublicUser[]> => {
        const conditions: Record<string, unknown>[] = [{ userId: { $ne: excludeUserId } }];
        if (filter.ids) conditions.push({ userId: { $in: filter.ids } });
        if (filter.text) {
            const escaped = filter.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            conditions.push({
                $or: [{ userName: { $regex: escaped, $options: "i" } }, { userId: { $regex: `^${escaped}` } }],
            });
        }
        return userModel
            .find({ $and: conditions })
            .sort({ userName: 1, userId: 1 })
            .limit(limit)
            .select("-_id userId userName")
            .lean<PublicUser[]>()
            .exec();
    };

    static deleteUser = async (userId: string): Promise<void> => {
        await userModel.deleteOne({ userId }).exec();
    };
}
