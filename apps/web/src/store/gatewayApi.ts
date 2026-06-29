import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

export interface GatewaySnapshot {
  timestamp: string;
  solarW: number;
  homeLoadW: number;
  batteryW: number;
  gridW: number;
  batteryPct: number;
  connectedToTesla: boolean;
  solarToHome: number;
  solarToBattery: number;
  solarToGrid: number;
  gridToHome: number;
  gridToBattery: number;
}

export const gatewayApi = createApi({
  reducerPath: 'gatewayApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/gateway',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  endpoints: (builder) => ({
    getSnapshot: builder.query<GatewaySnapshot, void>({
      query: () => '/snapshot',
    }),
    getSOE: builder.query<{ percentage: number }, void>({
      query: () => '/soe',
    }),
  }),
});

export const { useGetSnapshotQuery, useGetSOEQuery } = gatewayApi;
