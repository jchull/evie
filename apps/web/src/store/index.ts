import { configureStore } from '@reduxjs/toolkit';
import { authApi } from './authApi.js';
import { vehiclesApi } from './vehiclesApi.js';
import { tripsApi } from './tripsApi.js';
import { analyticsApi } from './analyticsApi.js';
import { chargingApi } from './chargingApi.js';
import { usersApi } from './usersApi.js';
import { gatewayApi } from './gatewayApi.js';
import authReducer from './authSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [authApi.reducerPath]: authApi.reducer,
    [vehiclesApi.reducerPath]: vehiclesApi.reducer,
    [tripsApi.reducerPath]: tripsApi.reducer,
    [analyticsApi.reducerPath]: analyticsApi.reducer,
    [chargingApi.reducerPath]: chargingApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    [gatewayApi.reducerPath]: gatewayApi.reducer,
  },
  middleware: (getDefault) =>
    getDefault()
      .concat(authApi.middleware)
      .concat(vehiclesApi.middleware)
      .concat(tripsApi.middleware)
      .concat(analyticsApi.middleware)
      .concat(chargingApi.middleware)
      .concat(usersApi.middleware)
      .concat(gatewayApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
