import User from "../models/User.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

//Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
};

// Never send the password hash back to the client.
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  credits: user.credits,
  isMaster: Boolean(user.isMaster),
});

//API to register user
export const registerUser = async (req, res) => {
  const { name, email, password } = req.body;

  try {
    if (!name?.trim() || !email?.trim() || !password) {
      return res.json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    if (password.length < 6) {
      return res.json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userExists = await User.findOne({ email: normalizedEmail });

    if (userExists) {
      return res.json({ success: false, message: "User already exists" });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    const token = generateToken(user._id);
    res.json({ success: true, token, user: publicUser(user) });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

//API to login user
export const loginUser = async (req, res) => {
  const { email, password } = req.body;
  try {
    if (!email?.trim() || !password) {
      return res.json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });

    if (user) {
      const isMatch = await bcrypt.compare(password, user.password);

      if (isMatch) {
        const token = generateToken(user._id);
        return res.json({ success: true, token, user: publicUser(user) });
      }
    }
    return res.json({ success: false, message: "Invalid email or password" });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};

//API to get user details
export const getUser = async (req, res) => {
  try {
    return res.json({ success: true, user: publicUser(req.user) });
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
};
