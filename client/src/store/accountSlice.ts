import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type AccountState = {
    // In agorot. undefined when the account service didn't answer.
    balance: number | undefined;
};

const initialState: AccountState = { balance: undefined };

export const accountSlice = createSlice({
    name: "account",
    initialState,
    reducers: {
        balanceLoaded: (state, action: PayloadAction<number | undefined>) => {
            state.balance = action.payload;
        },
    },
});

export const { balanceLoaded } = accountSlice.actions;
