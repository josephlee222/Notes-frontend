import { createContext, useContext } from 'react';

// Stands in for src/AuthContext.jsx (see preview.mjs).
export const Auth = createContext({ user: null, updateUser: () => {} });
export const useAuth = () => useContext(Auth);
