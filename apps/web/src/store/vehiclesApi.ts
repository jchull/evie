import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

interface Vehicle {
  id: string;
  brand: string;
  displayName: string;
  model: string;
  year: number;
  vin: string;
  batteryCapacityKwh: number;
  disconnected: boolean;
  syncConfig: {
    enabled: boolean;
    mode: string;
    pollingIntervalSeconds: number;
    tripGapMinutes: number;
  };
}

export const vehiclesApi = createApi({
  reducerPath: 'vehiclesApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/vehicles',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Vehicle'],
  endpoints: (builder) => ({
    getVehicles: builder.query<Vehicle[], void>({
      query: () => '/',
      providesTags: ['Vehicle'],
    }),
    getVehicle: builder.query<Vehicle, string>({
      query: (id) => `/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Vehicle', id }],
    }),
    deleteVehicle: builder.mutation<void, string>({
      query: (id) => ({ url: `/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Vehicle'],
    }),
    updateSyncConfig: builder.mutation<void, { id: string; config: Partial<Vehicle['syncConfig']> }>({
      query: ({ id, config }) => ({ url: `/${id}/sync-config`, method: 'PUT', body: config }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Vehicle', id }],
    }),
    syncNow: builder.mutation<void, string>({
      query: (id) => ({ url: `/${id}/sync-now`, method: 'POST' }),
    }),
  }),
});

export const {
  useGetVehiclesQuery,
  useGetVehicleQuery,
  useDeleteVehicleMutation,
  useUpdateSyncConfigMutation,
  useSyncNowMutation,
} = vehiclesApi;
