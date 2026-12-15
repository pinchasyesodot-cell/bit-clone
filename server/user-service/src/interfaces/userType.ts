export interface User {
    // 9 digits, as a string, so an ID that starts with 0 keeps it
    userId: string;
    userName: string;
    password: string;
}

export type UserWithoutPassword = Omit<User, "password">;

export type UserLogin = Omit<User, "userName">;

export type PublicUser = Pick<User, "userId" | "userName">;

export interface UserSearchQuery {
    search?: string;
    // comma-separated
    ids?: string;
    limit: number;
}

export interface UserCreatedEvent {
    type: "USER_CREATED";
    payload: { userId: string };
}
