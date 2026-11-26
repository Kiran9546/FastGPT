import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// bcrypt work factor. Existing hashes made with a lower factor still verify
// and are upgraded transparently the next time that user signs in.
export const BCRYPT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    password: { type: String, required: true },
    // Spending is guarded atomically in services/credits.js, so it never
    // goes below zero.
    credits: { type: Number, default: 20 },

    /*
     * Master (owner) accounts never spend credits and never need to buy any.
     * Only the makeMaster.js CLI can set this; no API accepts it.
     */
    isMaster: { type: Boolean, default: false },

    /*
     * Embedded in every JWT. Bumping it (sign out everywhere, password
     * change) invalidates all tokens issued before, without a token store.
     */
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

const User = mongoose.model("User", userSchema);

export default User;
