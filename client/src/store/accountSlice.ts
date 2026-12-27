import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type AccountState = {
    // In agorot. null when the account service didn't answer.
    balance: number | null;
};

const initialState: AccountState = { balance: null };

export const accountSlice = createSlice({
    name: "account",
    initialState,
    reducers: {
        balanceLoaded: (state, action: PayloadAction<number | null>) => {
            state.balance = action.payload;
        },
    },
});

export const { balanceLoaded } = accountSlice.actions;
