import { createApi, fetchBaseQuery, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';
import { setCredentials, clearCredentials } from './authSlice.js';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/v1',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    if (token) headers.set('authorization', `Bearer ${token}`);
    return headers;
  },
  credentials: 'include',
});

// Wrapper that re-tries once after a silent token refresh on 401
const baseQueryWithReauth: BaseQueryFn = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    // Try to refresh
    const refresh = await rawBaseQuery(
      { url: '/auth/refresh', method: 'POST' },
      api,
      extraOptions
    );
    if (refresh.data) {
      const data = refresh.data as { accessToken: string };
      const state = (api.getState() as RootState).auth;
      if (state.user) {
        api.dispatch(setCredentials({ user: state.user, accessToken: data.accessToken }));
        result = await rawBaseQuery(args, api, extraOptions);
      }
    } else {
      api.dispatch(clearCredentials());
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: 'baseApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Vehicle', 'Trip', 'ChargingSession', 'UserSettings'],
  endpoints: () => ({}),
});
