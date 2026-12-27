import { createSlice } from '@reduxjs/toolkit';

const tokenKey = import.meta.env.VITE_TOKEN_STORAGE_KEY || 'krikbuzz_token';
const userKey = `${tokenKey}_user`;

function readUser() {
  try {
    return JSON.parse(localStorage.getItem(userKey) || 'null');
  } catch {
    return null;
  }
}

const initialState = {
  token: localStorage.getItem(tokenKey),
  user: readUser(),
  error: null
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signedIn(state, action) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.error = null;
      localStorage.setItem(tokenKey, action.payload.token);
      localStorage.setItem(userKey, JSON.stringify(action.payload.user));
    },
    signedOut(state) {
      state.token = null;
      state.user = null;
      state.error = null;
      localStorage.removeItem(tokenKey);
      localStorage.removeItem(userKey);
    },
    authFailed(state, action) {
      state.error = action.payload;
    },
    clearAuthError(state) {
      state.error = null;
    }
  }
});

export const { signedIn, signedOut, authFailed, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
