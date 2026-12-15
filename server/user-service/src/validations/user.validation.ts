import joi from "joi";
import type { User, UserLogin, UserSearchQuery } from "../interfaces/userType.js";

// A string, so an ID that starts with 0 keeps it.
const userId = joi
    .string()
    .required()
    .pattern(/^\d{9}$/)
    .messages({
        "string.base": "User ID must be a text string of 9 digits",
        "string.empty": "User ID is required",
        "string.pattern.base": "User ID must be exactly 9 digits long",
        "any.required": "User ID is a required field",
    });

// Printable ASCII only: catches a password typed with the keyboard in Hebrew by mistake,
// and keeps one character = one byte, so the 72-character limit matches bcrypt's 72-byte limit.
const password = joi
    .string()
    .required()
    .min(6)
    .max(72)
    .pattern(/^[\x20-\x7E]+$/)
    .message("Password can contain only English letters, digits, symbols and spaces")
    .pattern(/\S/)
    .message("Password cannot be only spaces")
    .messages({
        "string.empty": "Password is required",
        "string.min": "Password must be at least 6 characters long",
        "string.max": "Password must be at most 72 characters long",
    });

// Users log in with their ID: it is unique, while two people may share a name.
export const loginValidationSchema = joi.object<UserLogin>({ userId, password });

export const userValidationSchema = loginValidationSchema.append<User>({
    userName: joi.string().required().trim().messages({
        "string.empty": "User name is required",
        "string.trimmed": "User name cannot have leading or trailing whitespace",
    }),
});

export const userSearchSchema = joi.object<UserSearchQuery>({
    search: joi.string().trim().min(1).max(50).messages({
        "string.min": "Search must not be empty",
        "string.max": "Search must be at most 50 characters",
    }),
    // A comma-separated list of IDs, to show names next to the IDs in a list of requests.
    ids: joi
        .string()
        .pattern(/^\d{9}(,\d{9}){0,99}$/)
        .message("ids must be up to 100 IDs of 9 digits, separated by commas"),
    limit: joi.number().integer().min(1).max(50).default(20),
});
