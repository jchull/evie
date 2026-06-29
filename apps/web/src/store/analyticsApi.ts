import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

export const analyticsApi = createApi({
  reducerPath: 'analyticsApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/analytics',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  endpoints: (builder) => ({
    getSummary: builder.query<{
      totalTrips: number;
      totalDistanceMiles: number;
      totalEnergyKwh: number;
      avgEfficiencyWhPerMile: number;
    }, { vehicleId?: string; from?: string; to?: string }>({
      query: (params) => ({ url: '/summary', params }),
    }),
    getEfficiencyTrend: builder.query<
      Array<{ date: string; avgEfficiencyWhPerMile: number; avgTempCelsius: number | null; tripCount: number }>,
      { vehicleId?: string; granularity?: 'day' | 'week'; from?: string; to?: string }
    >({
      query: (params) => ({ url: '/efficiency-trend', params }),
    }),
    getTemperatureImpact: builder.query<
      Array<{ tripId: string; avgTempCelsius: number; efficiencyWhPerMile: number; distanceMiles: number; startTime: string }>,
      { vehicleId?: string }
    >({
      query: (params) => ({ url: '/temperature-impact', params }),
    }),
    getSpeedProfile: builder.query<
      Array<{ _id: number | string; count: number }>,
      { vehicleId?: string }
    >({
      query: (params) => ({ url: '/speed-profile', params }),
    }),
  }),
});

export const {
  useGetSummaryQuery,
  useGetEfficiencyTrendQuery,
  useGetTemperatureImpactQuery,
  useGetSpeedProfileQuery,
} = analyticsApi;
