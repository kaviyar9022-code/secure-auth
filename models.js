const { Schema, model } = require('mongoose');

exports.User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true }));

exports.Otp = model('Otp', new Schema({
  email: { type: String, required: true },
  purpose: { type: String, required: true },
  codeHash: String,
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, expires: 0 },
}));

exports.Session = model('Session', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  expiresAt: { type: Date, expires: 0 },
}));
