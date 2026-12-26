import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

export const AuthContext = createContext();

// Create base Axios instance
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
});

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token') || sessionStorage.getItem('token') || null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  // Synchronously ensure Authorization header is attached whenever token exists
  if (token && !api.defaults.headers.common['Authorization']) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  // Handle Theme application
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Global 401 Interceptor: Only purge session if user is not actively logging in
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          // If 401 happens on an authenticated route, clear stale token
          localStorage.removeItem('token');
          sessionStorage.removeItem('token');
          delete api.defaults.headers.common['Authorization'];
          setToken(null);
          setUser(null);
        }
        return Promise.reject(error);
      }
    );

    return () => {
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  // Load User Profile on initial mount
  useEffect(() => {
    const loadProfile = async () => {
      const storedToken = localStorage.getItem('token') || sessionStorage.getItem('token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      // Guarantee token header is set before request
      api.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;

      try {
        const res = await api.get('/auth/profile');
        if (res.data.success) {
          setUser(res.data.user);
          setTheme(res.data.user.themePreference || 'light');
        }
      } catch (err) {
        // Clear invalid token silently
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
        delete api.defaults.headers.common['Authorization'];
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  // Register
  const register = async (username, email, password) => {
    try {
      const res = await api.post('/auth/register', { username, email, password });
      if (res.data.success) {
        const receivedToken = res.data.token;
        sessionStorage.setItem('token', receivedToken);
        
        // Immediately set Axios header synchronously
        api.defaults.headers.common['Authorization'] = `Bearer ${receivedToken}`;
        
        setToken(receivedToken);
        setUser(res.data.user);
        toast.success('Registration successful! Welcome aboard.');
        return { success: true };
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Registration failed.';
      toast.error(msg);
      return { success: false, error: msg };
    }
  };

  // Login
  const login = async (email, password, rememberMe) => {
    try {
      const res = await api.post('/auth/login', { email, password, rememberMe });
      if (res.data.success) {
        const receivedToken = res.data.token;
        if (rememberMe) {
          localStorage.setItem('token', receivedToken);
        } else {
          sessionStorage.setItem('token', receivedToken);
        }

        // Immediately set Axios header synchronously
        api.defaults.headers.common['Authorization'] = `Bearer ${receivedToken}`;

        setToken(receivedToken);
        setUser(res.data.user);
        setTheme(res.data.user.themePreference || 'light');
        toast.success('Successfully logged in!');
        return { success: true };
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Login failed.';
      toast.error(msg);
      return { success: false, error: msg };
    }
  };

  // Logout
  const logout = () => {
    localStorage.removeItem('token');
    sessionStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    toast.success('Logged out successfully.');
  };

  // Update Settings/Profile
  const updateSettings = async (profileData) => {
    try {
      const res = await api.put('/auth/profile', profileData);
      if (res.data.success) {
        setUser(res.data.user);
        setTheme(res.data.user.themePreference);
        toast.success('Settings updated successfully.');
        return { success: true };
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update settings.';
      toast.error(msg);
      return { success: false, error: msg };
    }
  };

  // Toggle Theme helper
  const toggleTheme = async () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    if (user) {
      try {
        await api.put('/auth/profile', { themePreference: nextTheme });
      } catch (err) {
        console.warn('Failed to persist theme preference on server');
      }
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      theme,
      register,
      login,
      logout,
      updateSettings,
      toggleTheme
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
