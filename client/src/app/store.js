import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice.js';
import matchReducer from '../features/match/matchSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    match: matchReducer
  }
});
