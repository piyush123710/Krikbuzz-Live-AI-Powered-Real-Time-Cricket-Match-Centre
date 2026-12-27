import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { generateCommentary } from '../ai/commentaryService.js';
import { scoreOver } from '../services/predictionService.js';
import { generateDelivery, nextBatter } from './ballGenerator.js';
import { publishMatchEvent } from '../websocket/eventBus.js';
import { withMatchLock } from '../services/matchLock.js';
import { sendWicketNotifications } from '../services/notificationService.js';

async function restartCycle(match) {
  const teams = match.teams;
  const restarted = await Match.findOneAndUpdate(
    { matchId: match.matchId, cycleId: match.cycleId, status: 'complete' },
    {
      $inc: { cycleId: 1 },
      $set: {
        status: 'live',
        innings: 1,
        score: 0,
        wickets: 0,
        legalBalls: 0,
        overStarted: false,
        striker: 'Rohit Sharma',
        nonStriker: 'Shubman Gill',
        nextBatterIndex: 2,
        recentBalls: [],
        teams
      }
    },
    { returnDocument: 'after' }
  );
  if (restarted) {
    await publishMatchEvent({
      type: 'match_reset',
      matchId: restarted.matchId,
      cycleId: restarted.cycleId,
      lastSeq: restarted.lastSeq
    });
  }
}

async function generateInningsSummary(match, innings) {
  const balls = await Ball.find({ matchId: match.matchId, cycleId: match.cycleId, innings }).sort({ seq: 1 }).lean();
  const summaryFacts = {
    runs: balls.reduce((total, ball) => total + ball.runs, 0),
    wickets: balls.filter((ball) => ball.wicket).length,
    overs: Math.floor(balls.filter((ball) => ball.legal).length / 6),
    sixes: balls.filter((ball) => ball.batsmanRuns === 6).length,
    fours: balls.filter((ball) => ball.batsmanRuns === 4).length
  };
  const highlights = [
    `${summaryFacts.runs} runs scored in the innings.`,
    `${summaryFacts.wickets} wickets fell.`,
    `${summaryFacts.fours} fours and ${summaryFacts.sixes} sixes were hit.`
  ];
  await publishMatchEvent({
    type: 'innings_summary',
    matchId: match.matchId,
    cycleId: match.cycleId,
    innings,
    highlights
  });
}

export async function simulateOneBall() {
  const match = await Match.findOne({ matchId: process.env.DEMO_MATCH_ID || 'demo' });
  if (!match) throw new Error('Demo match is not initialized');
  if (match.status !== 'live') {
    const delay = Math.max(0, Number(process.env.MATCH_RESTART_DELAY_MS) || 5000);
    if (Date.now() - match.updatedAt.getTime() >= delay) await restartCycle(match);
    return null;
  }
  const startsOver = !match.overStarted;
  const delivery = generateDelivery(match);
  const seq = match.lastSeq + 1;
  let ball;
  try {
    ball = await Ball.create({ ...delivery, seq });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    ball = await Ball.findOne({ matchId: match.matchId, seq });
    if (!ball) throw error;
  }
  const runs = match.score + ball.runs;
  const wickets = match.wickets + (ball.wicket ? 1 : 0);
  const legalBalls = match.legalBalls + (ball.legal ? 1 : 0);
  let striker = match.striker;
  let nonStriker = match.nonStriker;
  let nextBatterIndex = match.nextBatterIndex;
  if (ball.wicket && wickets < 10) {
    striker = nextBatter(match);
    nextBatterIndex += 1;
  }
  if (ball.batsmanRuns % 2 === 1) [striker, nonStriker] = [nonStriker, striker];
  if (ball.legal && legalBalls > 0 && legalBalls % 6 === 0) [striker, nonStriker] = [nonStriker, striker];
  const completedOver = ball.legal && legalBalls > 0 && legalBalls % 6 === 0;
  const completedInnings = legalBalls >= (Number(process.env.OVERS_PER_INNINGS) || 20) * 6 || wickets >= 10;
  const completedMatch = match.innings === 2 && completedInnings;
  const update = {
    $set: {
      score: runs,
      wickets,
      legalBalls,
      overStarted: !(completedOver || completedInnings),
      striker,
      nonStriker,
      nextBatterIndex,
      status: completedMatch ? 'complete' : 'live',
      recentBalls: [...match.recentBalls, ball.wicket ? 'W' : String(ball.runs)].slice(-6),
      updatedAt: new Date()
    },
    $inc: { lastSeq: 1 }
  };
  if (completedInnings && match.innings === 1) {
    update.$set.innings = 2;
    update.$set.score = 0;
    update.$set.wickets = 0;
    update.$set.legalBalls = 0;
    update.$set.overStarted = false;
    update.$set.striker = 'David Warner';
    update.$set.nonStriker = 'Travis Head';
    update.$set.nextBatterIndex = 2;
  }
  const updated = await Match.findOneAndUpdate(
    { matchId: match.matchId, lastSeq: match.lastSeq, cycleId: match.cycleId },
    update,
    { returnDocument: 'after' }
  );
  if (!updated) throw new Error('Match sequence changed while writing a delivery');

  const event = {
    ...ball.toObject(),
    type: 'ball',
    score: updated.score,
    wickets: updated.wickets,
    legalBalls: updated.legalBalls,
    inningsNow: updated.innings,
    matchStatus: updated.status,
    strikerNow: updated.striker,
    nonStrikerNow: updated.nonStriker
  };
  await publishMatchEvent(event);
  if (ball.wicket) {
    void sendWicketNotifications(event).catch((error) => console.error('Wicket notification failed:', error));
  }
  void generateCommentary(event).then(async (commentary) => {
    await Ball.updateOne({ matchId: ball.matchId, seq }, { $set: { commentary } });
    await publishMatchEvent({ type: 'commentary', matchId: ball.matchId, cycleId: ball.cycleId, seq, commentary });
  }).catch((error) => console.error('Commentary worker failed:', error));

  if (startsOver) {
    await publishMatchEvent({
      type: 'prediction_locked',
      matchId: ball.matchId,
      cycleId: ball.cycleId,
      innings: ball.innings,
      over: ball.over
    });
  }
  if (completedOver || completedInnings) {
    void scoreOver(ball.matchId, ball.cycleId, ball.innings, ball.over).then(async (results) => {
      if (!results.length) return;
      await publishMatchEvent({ type: 'prediction_result', matchId: ball.matchId, cycleId: ball.cycleId, innings: ball.innings, over: ball.over, results });
      await publishMatchEvent({ type: 'leaderboard', matchId: ball.matchId });
    }).catch((error) => console.error('Prediction scoring failed:', error));
  }
  if (completedInnings) {
    void generateInningsSummary(match, ball.innings).catch((error) => console.error('Innings summary failed:', error));
    if (completedMatch) {
      const delay = Math.max(0, Number(process.env.MATCH_RESTART_DELAY_MS) || 5000);
      setTimeout(() => restartCycle(updated).catch((error) => console.error('Match reset failed:', error)), delay).unref();
    }
  }
  return event;
}

export async function withSimulatorLock(work) {
  return withMatchLock(process.env.DEMO_MATCH_ID || 'demo', work);
}

export async function startSimulator() {
  if (process.env.SIMULATOR_ENABLED === 'false') return () => {};
  const intervalMs = Math.max(500, Number(process.env.BALL_INTERVAL_MS) || 3000);
  let active = false;
  const tick = async () => {
    if (active) return;
    active = true;
    try {
      await withSimulatorLock(simulateOneBall);
    } catch (error) {
      console.error('Simulator tick failed:', error);
    } finally {
      active = false;
    }
  };
  await tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
