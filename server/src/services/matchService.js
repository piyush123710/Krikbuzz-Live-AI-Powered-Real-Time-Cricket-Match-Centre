import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import ApiError from '../utils/ApiError.js';
import { calculateRunRate, formatOvers } from '../utils/scoring.js';

export async function ensureDemoMatch() {
  const matchId = process.env.DEMO_MATCH_ID || 'demo';
  try {
    await Match.findOneAndUpdate(
      { matchId },
      { $setOnInsert: { matchId } },
      { returnDocument: 'after', upsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  const raw = await Match.collection.findOne({ matchId });
  if (!raw) throw new Error(`Failed to initialize demo match "${matchId}"`);

  const striker = typeof raw.striker === 'string'
    ? raw.striker
    : raw.striker?.name;
  const nonStriker = typeof raw.nonStriker === 'string'
    ? raw.nonStriker
    : raw.nonStriker?.name;
  const isLegacy = !Array.isArray(raw.teams) ||
    typeof raw.score !== 'number' ||
    typeof raw.lastSeq !== 'number' ||
    !striker ||
    !nonStriker;

  if (isLegacy) {
    const lastBall = await Ball.collection.find({ matchId }).sort({ seq: -1 }).limit(1).next();
    const lastSeq = Math.max(Number(raw.lastSeq) || 0, Number(lastBall?.seq) || 0);
    await Match.collection.updateOne(
      { _id: raw._id },
      {
        $set: {
          cycleId: (Number(raw.cycleId) || 1) + 1,
          status: 'live',
          teams: ['India', 'Australia'],
          innings: 1,
          score: 0,
          wickets: 0,
          legalBalls: 0,
          overStarted: false,
          lastSeq,
          striker: 'Rohit Sharma',
          nonStriker: 'Shubman Gill',
          nextBatterIndex: 2,
          recentBalls: [],
          updatedAt: new Date()
        }
      }
    );
    console.info(`Migrated legacy demo match "${matchId}" to a fresh cycle; delivery sequence continues at ${lastSeq}.`);
  } else if (typeof raw.overStarted !== 'boolean') {
    const lastBall = await Ball.collection.find({
      matchId,
      cycleId: raw.cycleId,
      innings: raw.innings,
      over: Math.floor((raw.legalBalls || 0) / 6)
    }).sort({ seq: -1 }).limit(1).next();
    await Match.collection.updateOne(
      { _id: raw._id },
      { $set: { overStarted: Boolean(lastBall) } }
    );
  }
  return Match.findOne({ matchId });
}

export async function getMatchView(match) {
  const [latestBalls, batterRows, bowlerRows] = await Promise.all([
    Ball.find({ matchId: match.matchId, cycleId: match.cycleId, innings: match.innings })
      .sort({ seq: -1 }).limit(12).lean(),
    Ball.aggregate([
      { $match: { matchId: match.matchId, cycleId: match.cycleId, innings: match.innings } },
      { $group: { _id: '$batsman', runs: { $sum: '$batsmanRuns' }, balls: { $sum: { $cond: ['$batterBallFaced', 1, 0] } } } },
      { $sort: { runs: -1, balls: 1 } },
      { $limit: 10 }
    ]),
    Ball.aggregate([
      { $match: { matchId: match.matchId, cycleId: match.cycleId, innings: match.innings } },
      { $group: { _id: '$bowler', runs: { $sum: '$runs' }, wickets: { $sum: { $cond: ['$wicket', 1, 0] } }, legalBalls: { $sum: { $cond: ['$legal', 1, 0] } } } },
      { $sort: { wickets: -1, runs: 1 } },
      { $limit: 10 }
    ])
  ]);
  return {
    id: match.matchId,
    matchId: match.matchId,
    cycleId: match.cycleId,
    status: match.status,
    teams: match.teams,
    innings: match.innings,
    score: match.score,
    wickets: match.wickets,
    legalBalls: match.legalBalls,
    overs: formatOvers(match.legalBalls),
    runRate: calculateRunRate(match.score, match.legalBalls),
    lastSeq: match.lastSeq,
    striker: match.striker,
    nonStriker: match.nonStriker,
    battingScorecard: batterRows,
    bowlingScorecard: bowlerRows.map((row) => ({ ...row, overs: formatOvers(row.legalBalls) })),
    recentBalls: latestBalls.reverse().map((ball) => ({
      ...ball,
      label: ball.wicket ? 'W' : ball.runs === 6 ? '6' : ball.runs === 4 ? '4' : String(ball.runs)
    }))
  };
}

export async function listMatches() {
  const match = await ensureDemoMatch();
  return [await getMatchView(match)];
}

export async function readBalls(matchId, since = 0) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) throw new ApiError(404, 'Match not found');
  const sequence = Number(since);
  if (!Number.isSafeInteger(sequence) || sequence < 0) throw new ApiError(400, 'since must be a non-negative integer');
  return Ball.find({ matchId, seq: { $gt: sequence } }).sort({ seq: 1 }).lean();
}
