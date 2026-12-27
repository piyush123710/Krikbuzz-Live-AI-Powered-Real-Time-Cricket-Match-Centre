import Ball from '../models/Ball.js';
import Match from '../models/Match.js';
import Prediction from '../models/Prediction.js';
import ApiError from '../utils/ApiError.js';
import { bucketForRuns, calculatePredictionPoints } from '../utils/scoring.js';
import { withMatchLock } from './matchLock.js';

export async function createPrediction(matchId, user, body) {
  const { innings, over, bucket } = body || {};
  if (!Number.isInteger(innings) || innings < 1 || !Number.isInteger(over) || over < 0 ||
      !['0-5', '6-10', '11+'].includes(bucket)) {
    throw new ApiError(400, 'innings, a zero-based over, and a valid bucket are required');
  }
  let prediction;
  const acquired = await withMatchLock(matchId, async () => {
    const match = await Match.findOne({ matchId });
    if (!match) throw new ApiError(404, 'Match not found');
    const currentOver = Math.floor(match.legalBalls / 6);
    if (match.status !== 'live' || match.innings !== innings || currentOver !== over ||
        match.overStarted || match.wickets >= 10) {
      throw new ApiError(409, 'Predictions are locked because this over has started or is not open');
    }
    try {
      prediction = await Prediction.create({
        userId: user._id,
        userName: user.name,
        matchId,
        cycleId: match.cycleId,
        innings,
        over,
        bucket,
        status: 'pending',
        points: 0
      });
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'You already predicted this over');
      throw error;
    }
  });
  if (!acquired) throw new ApiError(409, 'Match is updating; try your prediction again');
  return prediction;
}

export async function scoreOver(matchId, cycleId, innings, over) {
  const [predictions, balls] = await Promise.all([
    Prediction.find({ matchId, cycleId, innings, over, status: 'pending' }),
    Ball.find({ matchId, cycleId, innings, over }).lean()
  ]);
  if (!predictions.length) return [];
  const actualRuns = balls.reduce((sum, ball) => sum + ball.runs, 0);
  const actualBucket = bucketForRuns(actualRuns);
  const outcomes = [];
  for (const prediction of predictions) {
    prediction.points = calculatePredictionPoints(prediction.bucket, actualBucket);
    prediction.status = 'scored';
    await prediction.save();
    outcomes.push({
      userId: prediction.userId.toString(),
      userName: prediction.userName,
      bucket: prediction.bucket,
      actualBucket,
      points: prediction.points,
      innings,
      over
    });
  }
  return outcomes;
}

export async function leaderboard(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) throw new ApiError(404, 'Match not found');
  return Prediction.aggregate([
    { $match: { matchId, cycleId: match.cycleId, status: 'scored' } },
    {
      $group: {
        _id: '$userId',
        name: { $last: '$userName' },
        points: { $sum: '$points' },
        correctPredictions: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
        predictions: { $sum: 1 }
      }
    },
    { $sort: { points: -1, correctPredictions: -1, name: 1 } },
    { $limit: 50 }
  ]);
}
