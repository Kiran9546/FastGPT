import React, { useState } from "react";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";

const Login = () => {
  const [state, setState] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { axios, setUser, saveToken } = useAppContext();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting) return;

    const url = state === "login" ? "/api/user/login" : "/api/user/register";

    try {
      setSubmitting(true);
      const { data } = await axios.post(url, { name, email, password });

      if (data.success) {
        // The token has to be stored before the user, so the context effect
        // that loads chats runs with a valid Authorization header.
        saveToken(data.token);
        if (data.user) setUser(data.user);
        toast.success(
          state === "login" ? "Welcome back!" : "Account created successfully",
        );
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="m-auto flex w-80 flex-col items-start gap-4 rounded-2xl border border-gray-200 bg-white p-8 py-12 text-gray-500 shadow-2xl sm:w-[352px] dark:border-white/10 dark:bg-[#1b1420] dark:text-gray-300"
    >
      <p className="m-auto text-2xl font-medium text-gray-800 dark:text-white">
        <span className="text-purple-600">User</span>{" "}
        {state === "login" ? "Login" : "Sign Up"}
      </p>

      {state === "register" && (
        <div className="w-full">
          <p className="text-sm">Name</p>
          <input
            onChange={(e) => setName(e.target.value)}
            value={name}
            placeholder="Enter your name"
            className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm outline-none focus:border-purple-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
            type="text"
            required
          />
        </div>
      )}

      <div className="w-full">
        <p className="text-sm">Email</p>
        <input
          onChange={(e) => setEmail(e.target.value)}
          value={email}
          placeholder="you@example.com"
          className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm outline-none focus:border-purple-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
          type="email"
          autoComplete="email"
          required
        />
      </div>

      <div className="w-full">
        <p className="text-sm">Password</p>
        <input
          onChange={(e) => setPassword(e.target.value)}
          value={password}
          placeholder="At least 6 characters"
          className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm outline-none focus:border-purple-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
          type="password"
          minLength={6}
          autoComplete={
            state === "login" ? "current-password" : "new-password"
          }
          required
        />
      </div>

      {state === "register" ? (
        <p className="text-sm">
          Already have an account?{" "}
          <span
            onClick={() => setState("login")}
            className="cursor-pointer text-purple-600 hover:underline"
          >
            Login here
          </span>
        </p>
      ) : (
        <p className="text-sm">
          Don&apos;t have an account?{" "}
          <span
            onClick={() => setState("register")}
            className="cursor-pointer text-purple-600 hover:underline"
          >
            Create one
          </span>
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full cursor-pointer rounded-lg bg-purple-600 py-2.5 font-medium text-white transition-all hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting
          ? "Please wait..."
          : state === "register"
            ? "Create Account"
            : "Login"}
      </button>
    </form>
  );
};

export default Login;
