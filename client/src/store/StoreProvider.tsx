"use client";

import { type JSX, useEffect, useState } from "react";
import { Provider } from "react-redux";
import { balanceLoaded } from "./accountSlice";
import { makeStore } from "./store";

type StoreProviderProps = {
    // From the server, in agorot; undefined when the account service didn't answer.
    balance: number | undefined;
    children: React.ReactNode;
};

export const StoreProvider = ({ balance, children }: StoreProviderProps): JSX.Element => {
    // Made once per tab, with the balance already in it.
    const [store] = useState(() => {
        const newStore = makeStore();
        newStore.dispatch(balanceLoaded(balance));
        return newStore;
    });

    // The server stays the source of truth: when the layout renders again with a new balance,
    // for example after router.refresh(), the store follows it.
    useEffect(() => {
        store.dispatch(balanceLoaded(balance));
    }, [store, balance]);

    return <Provider store={store}>{children}</Provider>;
};
