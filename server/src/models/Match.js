import mongoose from 'mongoose';

const inningsSchema = new mongoose.Schema({
  number: { type: Number, default: 1 },
  battingTeam: { type: String, default: 'India' },
  bowlingTeam: { type: String, default: 'Australia' },
  runs: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  legalBalls: { type: Number, default: 0 },
  batters: { type: [mongoose.Schema.Types.Mixed], default: [] },
  bowlers: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, { _id: false });

const matchSchema = new mongoose.Schema({
  matchId: { type: String, required: true, unique: true },
  cycleId: { type: Number, default: 1 },
  status: { type: String, enum: ['live', 'complete'], default: 'live' },
  format: { type: String, default: 'T20' },
  teams: { type: [String], default: ['India', 'Australia'] },
  innings: { type: Number, default: 1 },
  overStarted: { type: Boolean, default: false },
  score: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  legalBalls: { type: Number, default: 0 },
  lastSeq: { type: Number, default: 0 },
  striker: { type: String, default: 'Rohit Sharma' },
  nonStriker: { type: String, default: 'Shubman Gill' },
  nextBatterIndex: { type: Number, default: 2 },
  recentBalls: { type: [String], default: [] },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model('Match', matchSchema);
