import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subscription: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

schema.index({ userId: 1, 'subscription.endpoint': 1 }, { unique: true });
export default mongoose.model('PushSubscription', schema);
