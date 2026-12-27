import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  text: { type: String, required: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now }
});

chatMessageSchema.index({ matchId: 1, createdAt: -1 });
export default mongoose.model('ChatMessage', chatMessageSchema);
