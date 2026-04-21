import { useState, useEffect, createContext, useContext } from 'react';
import api from '../lib/api';
import { Business } from '../types';

interface AuthContextValue {
  business: Business | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);
export const useAuth = () => useContext(AuthContext);

export function useAuthProvider(): AuthContextValue {
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = async () => {
    try {
      const res = await api.get('/auth/me');
      setBusiness(res.data);
    } catch {
      setBusiness(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (localStorage.getItem('token')) fetchMe();
    else setLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    setBusiness(res.data.business);
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    const res = await api.post('/auth/register', { name, email, password, phone });
    localStorage.setItem('token', res.data.token);
    setBusiness(res.data.business);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setBusiness(null);
  };

  const refresh = fetchMe;

  return { business, loading, login, register, logout, refresh };
}
