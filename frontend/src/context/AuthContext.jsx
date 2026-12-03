import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getStoredToken, setStoredToken } from '../api';

const AuthContext = createContext(null);

export const DEMO_USERS = [
  {
    name: 'Aarav',
    email: 'aarav@campus.edu',
    block: 'Hostel Block A - 204',
    roleHint: '4 items listed • ECE Senior',
    accent: 'from-indigo-500 to-blue-600',
  },
  {
    name: 'Priya',
    email: 'priya@campus.edu',
    block: 'Hostel Block B - 112',
    roleHint: '3 items listed • 5.0★ Trust',
    accent: 'from-emerald-500 to-teal-600',
  },
  {
    name: 'Kabir',
    email: 'kabir@campus.edu',
    block: 'Hostel Block C - 308',
    roleHint: '3 items listed • CS Junior',
    accent: 'from-amber-500 to-orange-600',
  },
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.getMe();
      setUser(data.user || data);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const data = await api.login(email, password);
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const quickDemoLogin = async (email) => {
    return login(email, 'password123');
  };

  const register = async ({ name, email, block_location, password }) => {
    const data = await api.register({ name, email, block_location, password });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        quickDemoLogin,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
