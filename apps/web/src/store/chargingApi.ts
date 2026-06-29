import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

interface ChargingSession {
  id: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  energyAddedKwh: number;
  startBatteryPct: number;
  endBatteryPct: number;
  locationType: 'home' | 'supercharger' | 'destination' | 'other';
  superchargerName?: string;
  chargerType: string;
  maxPowerKw: number;
  costPerKwh: number;
  totalCostUsd: number;
}

export const chargingApi = createApi({
  reducerPath: 'chargingApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/charging',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['ChargingSession'],
  endpoints: (builder) => ({
    getSessions: builder.query<{
      items: ChargingSession[];
      total: number;
      page: number;
      pageSize: number;
      pages: number;
    }, { page?: number; pageSize?: number; vehicleId?: string; locationType?: string }>({
      query: (params) => ({ url: '/sessions', params }),
      providesTags: ['ChargingSession'],
    }),
    getChargingAnalytics: builder.query<{
      totalEnergyKwh: number;
      totalCostUsd: number;
      byLocationType: Record<string, { energyKwh: number; costUsd: number; sessions: number }>;
      costPerMileUsd: number | null;
    }, { vehicleId?: string }>({
      query: (params) => ({ url: '/analytics', params }),
    }),
  }),
});

export const { useGetSessionsQuery, useGetChargingAnalyticsQuery } = chargingApi;
