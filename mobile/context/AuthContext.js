// mobile/context/AuthContext.js
import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { bootstrap(); }, []);

  async function bootstrap() {
    try {
      const t = await AsyncStorage.getItem('token');
      const u = await AsyncStorage.getItem('user');
      if (t && u) { setToken(t); setUser(JSON.parse(u)); }
    } catch {}
    finally { setLoading(false); }
  }

  async function login(tokenVal, userVal) {
    await AsyncStorage.multiSet([['token', tokenVal], ['user', JSON.stringify(userVal)]]);
    setToken(tokenVal);
    setUser(userVal);
  }

  async function logout() {
    await AsyncStorage.multiRemove(['token', 'user']);
    setToken(null);
    setUser(null);
  }

  async function updateUser(partial) {
    const merged = { ...user, ...partial };
    await AsyncStorage.setItem('user', JSON.stringify(merged));
    setUser(merged);
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
