// apps/frontend/src/services/api-client.ts
import axios, { AxiosInstance, AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';

interface ApiError {
  code: string;
  message: string;
  statusCode: number;
  details?: any[];
}

interface ApiErrorEnvelope {
  code?: string;
  message?: string;
  statusCode?: number;
  error?: ApiError;
}

class ApiClient {
  private client: AxiosInstance;
  private authClient: AxiosInstance;
  private refreshTokenPromise: Promise<string> | null = null;
  private isBrowser = typeof window !== 'undefined';
  private maxRetryDelayMs = 3000;

  constructor() {
    const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:3000/v1';
    this.client = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      },
      withCredentials: true // Include cookies (for refresh token)
    });

    // Dedicated client for auth refresh to prevent interceptor recursion.
    this.authClient = axios.create({
      baseURL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      },
      withCredentials: true // Include cookies (for refresh token)
    });

    // Request interceptor - add auth token
    this.client.interceptors.request.use(
      config => {
        if (!this.isBrowser) {
          return config;
        }

        const token = window.localStorage.getItem('access_token');
        if (token) {
          const headers = AxiosHeaders.from(config.headers);
          headers.set('Authorization', `Bearer ${token}`);
          config.headers = headers;
        }
        return config;
      },
      error => Promise.reject(error)
    );

    // Response interceptor - handle token refresh
    this.client.interceptors.response.use(
      response => response,
      async error => {
        const originalRequest = error.config as (typeof error.config & { _retry?: boolean });
        const requestUrl = String(originalRequest?.url || '');

        // Handle 401 (token expired) with token refresh
        if (
          error.response?.status === 401 &&
          !originalRequest?._retry &&
          !requestUrl.includes('/auth/refresh')
        ) {
          originalRequest._retry = true;

          try {
            const newToken = await this.refreshToken();
            const headers = AxiosHeaders.from(originalRequest.headers);
            headers.set('Authorization', `Bearer ${newToken}`);
            originalRequest.headers = headers;
            return this.client(originalRequest);
          } catch (refreshError) {
            // Refresh failed - redirect to login
            if (this.isBrowser) {
              window.localStorage.removeItem('access_token');
              window.location.href = '/login';
            }
            return Promise.reject(refreshError);
          }
        }

        // Handle other errors
        if (this.shouldRetry(error, originalRequest)) {
          const delayMs = this.getRetryDelayMs(error);
          await this.delay(delayMs);
          return this.client(originalRequest);
        }

        return Promise.reject(this.parseError(error));
      }
    );
  }

  /**
   * Refresh access token
   */
  private async refreshToken(): Promise<string> {
    // Use promise to avoid multiple concurrent refresh requests
    if (this.refreshTokenPromise) {
      return this.refreshTokenPromise;
    }

    this.refreshTokenPromise = this.authClient
      .post('/auth/refresh')
      .then(response => {
        const token = response.data.data.accessToken;
        if (this.isBrowser) {
          window.localStorage.setItem('access_token', token);
        }
        return token;
      })
      .finally(() => {
        this.refreshTokenPromise = null;
      });

    return this.refreshTokenPromise;
  }

  /**
   * Parse error response
   */
  private parseError(error: AxiosError<ApiErrorEnvelope>): ApiError {
    if (error.response?.data) {
      const payload = error.response.data;
      if (payload.error) {
        return payload.error;
      }

      if (payload.code && payload.message) {
        return {
          code: payload.code,
          message: payload.message,
          statusCode: payload.statusCode || error.response.status
        };
      }

      return {
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred',
        statusCode: error.response.status
      };
    }

    return {
      code: error.code || 'NETWORK_ERROR',
      message: error.message || 'Network error',
      statusCode: error.response?.status || 0
    };
  }

  private shouldRetry(
    error: AxiosError,
    config?: InternalAxiosRequestConfig & { _retryRateLimit?: boolean }
  ): boolean {
    if (!config || config._retryRateLimit) {
      return false;
    }

    const method = (config.method || 'get').toUpperCase();
    const isIdempotent = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
    if (!isIdempotent) {
      return false;
    }

    const status = error.response?.status;
    if (status === 429 || status === 503) {
      config._retryRateLimit = true;
      return true;
    }

    return false;
  }

  private getRetryDelayMs(error: AxiosError): number {
    const headerValue = error.response?.headers?.['retry-after'];
    const parsed = Number(headerValue);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.min(parsed * 1000, this.maxRetryDelayMs);
    }
    return 300;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * GET request
   */
  get<T = any>(url: string, config?: any) {
    return this.client.get<any, T>(url, config);
  }

  /**
   * POST request
   */
  post<T = any>(url: string, data?: any, config?: any) {
    return this.client.post<any, T>(url, data, config);
  }

  /**
   * PATCH request
   */
  patch<T = any>(url: string, data?: any, config?: any) {
    return this.client.patch<any, T>(url, data, config);
  }

  /**
   * DELETE request
   */
  delete<T = any>(url: string, config?: any) {
    return this.client.delete<any, T>(url, config);
  }
}

export const apiClient = new ApiClient();
