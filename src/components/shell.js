import { createContext, useContext } from 'react';

export const ShellContext = createContext({ openDrawer: () => {}, toast: () => {} });
export const useShell = () => useContext(ShellContext);
