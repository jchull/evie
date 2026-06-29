import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from './index.js';

interface TripSummary {
  id: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  distanceMiles: number;
  energyUsedKwh: number;
  efficiencyWhPerMile: number;
  maxSpeedMph: number;
  avgSpeedMph: number;
  avgOutsideTempCelsius: number | null;
  startLocation: { lat: number; lng: number; address?: string };
  endLocation: { lat: number; lng: number; address?: string };
}

interface TripDetail extends TripSummary {
  weather: { source: string | null; avgTempCelsius: number | null; description: string | null };
  segmentCount: number;
  gapsFilledCount: number;
  routePoints: Array<{ lat: number; lng: number; ts: number; speedMph: number; powerKw: number }>;
}

interface PaginatedTrips {
  items: TripSummary[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export const tripsApi = createApi({
  reducerPath: 'tripsApi',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1/trips',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.accessToken;
      if (token) headers.set('authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ['Trip'],
  endpoints: (builder) => ({
    getTrips: builder.query<PaginatedTrips, { page?: number; pageSize?: number; vehicleId?: string; from?: string; to?: string }>({
      query: (params) => ({ url: '/', params }),
      providesTags: ['Trip'],
    }),
    getTrip: builder.query<TripDetail, string>({
      query: (id) => `/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Trip', id }],
    }),
    reprocessTrip: builder.mutation<{ queued: boolean }, string>({
      query: (id) => ({ url: `/${id}/reprocess`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Trip', id }],
    }),
  }),
});

export const { useGetTripsQuery, useGetTripQuery, useReprocessTripMutation } = tripsApi;
