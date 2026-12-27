import { createSlice } from '@reduxjs/toolkit';

const CACHE_KEY = 'krikbuzz_last_scorecard';
const SEQ_KEY = import.meta.env.VITE_LAST_SEQ_STORAGE_KEY || 'krikbuzz_last_seq';

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

const cached = readCache();
const initialState = {
  match: cached?.match || null,
  balls: cached?.balls || [],
  commentary: {},
  chat: [],
  leaderboard: [],
  connection: 'connecting',
  loading: true,
  offline: !navigator.onLine,
  error: null,
  lastSeq: Number(localStorage.getItem(SEQ_KEY)) || cached?.match?.lastSeq || 0
};

function cacheScorecard(state) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      match: state.match,
      balls: state.balls.slice(-30)
    }));
  } catch (error) {
    console.warn('Could not save the offline scorecard:', error);
  }
}

const matchSlice = createSlice({
  name: 'match',
  initialState,
  reducers: {
    matchLoaded(state, action) {
      state.match = action.payload;
      state.loading = false;
      state.error = null;
      const savedSeq = localStorage.getItem(SEQ_KEY);
      if (savedSeq === null) {
        state.lastSeq = Number(action.payload.lastSeq) || 0;
        localStorage.setItem(SEQ_KEY, String(state.lastSeq));
      } else {
        state.lastSeq = Number(savedSeq) || 0;
      }
      state.balls = action.payload.recentBalls || state.balls;
      cacheScorecard(state);
    },
    loadFailed(state, action) {
      state.loading = false;
      state.error = action.payload;
    },
    appendBall(state, action) {
      const ball = action.payload;
      state.lastSeq = Math.max(state.lastSeq, ball.seq || 0);
      if (ball.seq) localStorage.setItem(SEQ_KEY, String(state.lastSeq));
      if (state.balls.some((item) => item.seq === ball.seq)) return;
      state.balls.push(ball);
      state.balls = state.balls.slice(-60);
      if (state.match && ball.cycleId >= state.match.cycleId) {
        if (ball.cycleId > state.match.cycleId) {
          state.match.cycleId = ball.cycleId;
          state.match.innings = 1;
          state.match.score = 0;
          state.match.wickets = 0;
          state.match.legalBalls = 0;
          state.match.overs = '0.0';
          state.match.recentBalls = [];
          state.balls = [ball];
        }
        state.match.innings = ball.inningsNow || ball.innings;
        if (ball.score !== undefined) state.match.score = ball.score;
        if (ball.wickets !== undefined) state.match.wickets = ball.wickets;
        if (ball.legalBalls !== undefined) state.match.legalBalls = ball.legalBalls;
        state.match.overs = `${Math.floor(state.match.legalBalls / 6)}.${state.match.legalBalls % 6}`;
        state.match.lastSeq = ball.seq;
        state.match.status = ball.matchStatus || state.match.status;
        state.match.striker = ball.strikerNow || state.match.striker;
        state.match.nonStriker = ball.nonStrikerNow || state.match.nonStriker;
        state.match.runRate = state.match.legalBalls
          ? (state.match.score * 6 / state.match.legalBalls).toFixed(2)
          : '0.00';
        state.match.recentBalls = state.balls
          .filter((item) => item.cycleId === state.match.cycleId && item.innings === state.match.innings)
          .slice(-6)
          .map((item) => item.wicket ? 'W' : String(item.runs));
      }
      cacheScorecard(state);
    },
    updateCommentary(state, action) {
      state.commentary[action.payload.seq] = action.payload.commentary;
      const ball = state.balls.find((item) => item.seq === action.payload.seq);
      if (ball) ball.commentary = action.payload.commentary;
    },
    setChatHistory(state, action) {
      state.chat = action.payload;
    },
    addChatMessage(state, action) {
      if (!state.chat.some((item) => item._id === action.payload._id)) state.chat.push(action.payload);
      state.chat = state.chat.slice(-100);
    },
    setLeaderboard(state, action) {
      state.leaderboard = action.payload;
    },
    setConnection(state, action) {
      state.connection = action.payload;
    },
    setOffline(state, action) {
      state.offline = action.payload;
    },
    resetMatch(state, action) {
      state.match = {
        ...state.match,
        cycleId: action.payload.cycleId,
        innings: 1,
        score: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: '0.00',
        lastSeq: action.payload.lastSeq,
        status: 'live'
      };
      state.balls = [];
      state.commentary = {};
      state.lastSeq = action.payload.lastSeq;
      localStorage.setItem(SEQ_KEY, String(state.lastSeq));
      cacheScorecard(state);
    }
  }
});

export const {
  matchLoaded, loadFailed, appendBall, updateCommentary, setChatHistory,
  addChatMessage, setLeaderboard, setConnection, setOffline, resetMatch
} = matchSlice.actions;
export const getLastSequence = () => Number(localStorage.getItem(SEQ_KEY)) || 0;
export default matchSlice.reducer;
