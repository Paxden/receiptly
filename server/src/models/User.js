import mongoose from 'mongoose';

// The person who signs in. One user can own several companies (see Business).
const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 120 },
    email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    // password reset: only a hash of the emailed token is stored
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

export default mongoose.model('User', userSchema);
