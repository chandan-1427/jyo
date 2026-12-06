import { createContext, useContext } from "react";

export const CloseContext = createContext<() => void>(() => {});

// Closes the dialog it is called inside through the same exit as the X.
export const useDialogClose = () => useContext(CloseContext);
