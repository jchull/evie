import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { setCredentials, clearCredentials } from './authSlice.js';
import type { AppDispatch } from './index.js';

interface AuthResponse {
  accessToken: string;
  user: { id: string; email: string };
}

// Auth API uses a plain base query (no reauth loop — it IS the auth)
export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api/v1/auth', credentials: 'include' }),
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({ url: '/login', method: 'POST', body }),
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled;
        (dispatch as AppDispatch)(setCredentials({ user: data.user, accessToken: data.accessToken }));
      },
    }),
    register: builder.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({ url: '/register', method: 'POST', body }),
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        const { data } = await queryFulfilled;
        (dispatch as AppDispatch)(setCredentials({ user: data.user, accessToken: data.accessToken }));
      },
    }),
    logout: builder.mutation<{ ok: boolean }, void>({
      query: () => ({ url: '/logout', method: 'POST' }),
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        await queryFulfilled;
        (dispatch as AppDispatch)(clearCredentials());
      },
    }),
    refresh: builder.mutation<{ accessToken: string }, void>({
      query: () => ({ url: '/refresh', method: 'POST' }),
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation, useLogoutMutation } = authApi;
