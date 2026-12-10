import { createContext, useContext } from "react";

export const SimLiveContext = createContext(true);

export const useSimLive = () => useContext(SimLiveContext);
