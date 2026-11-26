import { useEffect, useState } from "react";
import axios from "axios";

/*
 * Which optional auth features the server has configured. Fetched once per
 * page load and shared, so "Forgot password?" only appears when the server
 * can actually send the email.
 */
let pending = null;

const load = () => {
  if (!pending) {
    pending = axios
      .get("/api/user/auth-options")
      .then(({ data }) => ({ passwordReset: Boolean(data?.passwordReset) }))
      .catch(() => {
        pending = null; // try again next time
        return { passwordReset: false };
      });
  }
  return pending;
};

export const useAuthOptions = () => {
  const [options, setOptions] = useState({
    passwordReset: false,
    loaded: false,
  });

  useEffect(() => {
    let alive = true;
    load().then((result) => alive && setOptions({ ...result, loaded: true }));
    return () => {
      alive = false;
    };
  }, []);

  return options;
};
