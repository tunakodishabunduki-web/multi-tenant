// apps/frontend/src/hooks/useAuth.ts
import { useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { authService } from '../services/auth.service';
import { useAppStore } from '../store/appStore';

export interface LoginCredentials {
  email: string;
  password: string;
  organizationId?: string;
  mfaCode?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  organizations: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
  }>;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
}

export const useAuth = () => {
  const { user, setUser, setAccessToken, clearAuth } = useAppStore();
  const isBrowser = typeof window !== 'undefined';

  // Check if user is authenticated
  const isAuthenticated = useCallback(() => {
    if (!isBrowser) return !!user;
    return !!user && !!window.localStorage.getItem('access_token');
  }, [isBrowser, user]);
  const authenticated = isAuthenticated();

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      return authService.login(credentials);
    },
    onSuccess: (data: AuthResponse) => {
      // Store tokens
      if (isBrowser) {
        window.localStorage.setItem('access_token', data.accessToken);
      }
      // Refresh token stored in HTTP-only cookie by server
      
      // Update store
      setUser(data.user);
      setAccessToken(data.accessToken);
    },
    onError: () => {
      clearAuth();
    }
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      return authService.logout();
    },
    onSuccess: () => {
      if (isBrowser) {
        window.localStorage.removeItem('access_token');
      }
      clearAuth();
    },
    onError: () => {
      if (isBrowser) {
        window.localStorage.removeItem('access_token');
      }
      clearAuth();
    }
  });

  // Refresh token mutation
  const refreshMutation = useMutation({
    mutationFn: async () => {
      return authService.refresh();
    },
    onSuccess: (data: any) => {
      if (isBrowser) {
        window.localStorage.setItem('access_token', data.accessToken);
      }
      setAccessToken(data.accessToken);
    },
    onError: () => {
      if (isBrowser) {
        window.localStorage.removeItem('access_token');
      }
      clearAuth();
    }
  });

  // Get current user query
  const { data: currentUser, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authService.getCurrentUser(),
    enabled: authenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  return {
    user: currentUser || user,
    isAuthenticated: authenticated,
    isLoading,
    login: loginMutation.mutate,
    logout: logoutMutation.mutate,
    refresh: refreshMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    loginError: loginMutation.error,
    logoutError: logoutMutation.error
  };
};
