import { configureStore } from "@reduxjs/toolkit";
import { accountSlice } from "./accountSlice";
import { sagaSlice } from "./sagaSlice";

// A function, not one shared store: on the server, a module-level store would be shared by every user.
export const makeStore = () =>
    configureStore({
        reducer: {
            account: accountSlice.reducer,
            saga: sagaSlice.reducer,
        },
    });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
