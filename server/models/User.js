import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    credits: { type: Number, default: 20 },

    /*
     * Master (owner) accounts never spend credits and never need to buy any.
     * Every credit check and deduction is skipped for them, so the `credits`
     * value above is simply ignored while this is true.
     */
    isMaster: { type: Boolean, default: false },
});

userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model("User", userSchema);

export default User;
