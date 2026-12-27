import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  matchId: { type: String, required: true },
  cycleId: { type: Number, required: true },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
  status: { type: String, enum: ['pending', 'scored'], default: 'pending' },
  points: { type: Number, default: 0 }
}, { timestamps: true });

predictionSchema.index(
  { userId: 1, matchId: 1, cycleId: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycleId: 1, innings: 1, over: 1 });

export default mongoose.model('Prediction', predictionSchema);
