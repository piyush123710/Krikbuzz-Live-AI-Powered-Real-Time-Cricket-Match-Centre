import Ball from '../models/Ball.js';
import Match from '../models/Match.js';
import ApiError from '../utils/ApiError.js';
import { formatOvers, calculateRunRate } from '../utils/scoring.js';

export async function answerMatchQuestion(matchId, question) {
  if (typeof question !== 'string' || !question.trim() || question.length > 300) {
    throw new ApiError(400, 'question is required and must be at most 300 characters');
  }
  const match = await Match.findOne({ matchId }).lean();
  if (!match) throw new ApiError(404, 'Match not found');
  const normalized = question.toLowerCase();
  if (/top scorer|most runs|highest scorer|who scored the most/.test(normalized)) {
    const [top] = await Ball.aggregate([
      { $match: { matchId, cycleId: match.cycleId } },
      { $group: { _id: '$batsman', runs: { $sum: '$batsmanRuns' } } },
      { $sort: { runs: -1 } },
      { $limit: 1 }
    ]);
    return {
      answer: top ? `${top._id} is the top scorer with ${top.runs} runs in this match.` : 'No batter has scored yet in this match.'
    };
  }
  if (/current score|score now|how many runs|scorecard/.test(normalized)) {
    return { answer: `${match.teams[match.innings - 1]} are ${match.score}/${match.wickets} after ${formatOvers(match.legalBalls)} overs. Run rate: ${calculateRunRate(match.score, match.legalBalls)}.` };
  }
  if (/how many (?:legal )?balls|overs bowled/.test(normalized)) {
    return { answer: `${formatOvers(match.legalBalls)} overs have been bowled in innings ${match.innings}.` };
  }
  if (/last ball|latest delivery|what happened/.test(normalized)) {
    const ball = await Ball.findOne({ matchId, cycleId: match.cycleId }).sort({ seq: -1 }).lean();
    return { answer: ball ? (ball.commentary || `${ball.runs} run${ball.runs === 1 ? '' : 's'} on the last delivery.`) : 'No deliveries have been recorded yet.' };
  }
  return { answer: 'I can only answer from match data currently available. Try asking for the top scorer, current score, overs bowled, or the last delivery.' };
}
