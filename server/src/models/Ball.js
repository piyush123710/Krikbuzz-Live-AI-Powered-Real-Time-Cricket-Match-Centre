import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  cycleId: { type: Number, required: true },
  seq: { type: Number, required: true },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  ball: { type: Number, required: true },
  runs: { type: Number, required: true },
  batsmanRuns: { type: Number, default: 0 },
  batterBallFaced: { type: Boolean, default: true },
  batsman: { type: String, required: true },
  bowler: { type: String, required: true },
  extras: { type: String, default: null },
  legal: { type: Boolean, required: true },
  wicket: { type: Boolean, default: false },
  commentary: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycleId: 1, innings: 1, over: 1 });

export default mongoose.model('Ball', ballSchema);
