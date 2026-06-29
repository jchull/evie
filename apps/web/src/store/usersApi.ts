import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

interface UserSettings {
  homeLocation: { lat: number; lng: number } | null;
  homeRadiusMiles: number;
  electricityRatePerKwh: number;
  units: 'imperial' | 'metric';
  hasOpenWeatherMapKey: boolean;
  teslaGatewayIp?: string;
}

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/users',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['UserSettings'],
  endpoints: (builder) => ({
    getSettings: builder.query<UserSettings, void>({
      query: () => '/me/settings',
      providesTags: ['UserSettings'],
    }),
    updateSettings: builder.mutation<void, Partial<UserSettings & { openWeatherMapApiKey?: string; teslaGatewayPassword?: string }>>({
      query: (body) => ({ url: '/me/settings', method: 'PUT', body }),
      invalidatesTags: ['UserSettings'],
    }),
    changePassword: builder.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/me/password', method: 'PUT', body }),
    }),
  }),
});

export const { useGetSettingsQuery, useUpdateSettingsMutation, useChangePasswordMutation } = usersApi;
