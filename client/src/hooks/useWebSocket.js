import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../services/api.js';
import { connectToMatch } from '../services/socketService.js';
import {
  addChatMessage, appendBall, getLastSequence, matchLoaded, resetMatch, setConnection,
  setLeaderboard, updateCommentary
} from '../features/match/matchSlice.js';

export function useWebSocket(matchId) {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.token);
  useEffect(() => {
    if (!matchId) return undefined;
    return connectToMatch(
      matchId,
      getLastSequence,
      (event) => {
        if (event.type === 'ball') dispatch(appendBall(event));
        if (event.type === 'commentary') dispatch(updateCommentary(event));
        if (event.type === 'chat') dispatch(addChatMessage(event.message));
        if (event.type === 'leaderboard') {
          api.leaderboard(matchId).then((data) => dispatch(setLeaderboard(data.leaderboard))).catch(console.error);
        }
        if (event.type === 'match_reset') {
          dispatch(resetMatch(event));
          api.matches().then((matches) => dispatch(matchLoaded(matches[0]))).catch(console.error);
        }
        if (event.type === 'replay_complete') {
          api.matches().then((matches) => dispatch(matchLoaded(matches[0]))).catch(console.error);
        }
      },
      (status) => dispatch(setConnection(status))
    );
  }, [dispatch, matchId, token]);
}
