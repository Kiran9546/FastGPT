import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { authHeader } from "../lib/auth";

axios.defaults.baseURL = import.meta.env.VITE_SERVER_URL;

const AppContext = createContext();

export const AppContextProvider = ({ children }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "light");
  const [token, setToken] = useState(localStorage.getItem("token") || null);

  // Only "loading" when there is a token to validate, otherwise the login
  // screen would be hidden behind a spinner on every fresh visit.
  const [loadingUser, setLoadingUser] = useState(
    Boolean(localStorage.getItem("token")),
  );

  /*
   * Keep the token in one place: state, localStorage and the axios default
   * header always move together.
   */
  const saveToken = useCallback((newToken) => {
    if (newToken) {
      localStorage.setItem("token", newToken);
      axios.defaults.headers.common.Authorization = authHeader(newToken);
    } else {
      localStorage.removeItem("token");
      delete axios.defaults.headers.common.Authorization;
    }
    setToken(newToken);
  }, []);

  const logout = useCallback(
    (message = "Logged out successfully") => {
      saveToken(null);
      setUser(null);
      setChats([]);
      setSelectedChat(null);
      if (message) toast.success(message);
    },
    [saveToken],
  );

  /*
   * Any 401 from an authenticated request means the session is over (token
   * expired, password changed, or "sign out everywhere"). Clear it once
   * instead of letting every screen show its own error.
   */
  useEffect(() => {
    const id = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response?.status;
        const url = error.config?.url || "";
        const isAuthAttempt =
          url.includes("/api/user/login") ||
          url.includes("/api/user/register") ||
          url.includes("/api/user/change-password");
        if (status === 401 && !isAuthAttempt && localStorage.getItem("token")) {
          saveToken(null);
          setUser(null);
          setChats([]);
          setSelectedChat(null);
          toast.error(
            error.response?.data?.message ||
              "Your session has ended. Please sign in again.",
            { id: "session-ended" },
          );
        }
        return Promise.reject(error);
      },
    );
    return () => axios.interceptors.response.eject(id);
  }, [saveToken]);

  // Credit balances always come from the server, never from client maths.
  const syncCredits = useCallback((credits) => {
    if (typeof credits !== "number") return;
    setUser((prev) => (prev && !prev.isMaster ? { ...prev, credits } : prev));
  }, []);

  const fetchUser = useCallback(async () => {
    const activeToken = localStorage.getItem("token");

    if (!activeToken) {
      setUser(null);
      setLoadingUser(false);
      return;
    }

    try {
      const { data } = await axios.get("/api/user/data", {
        headers: { Authorization: authHeader(activeToken) },
      });

      if (data.success) {
        setUser(data.user);
      } else {
        // The token is stale or invalid - drop it instead of looping.
        saveToken(null);
        setUser(null);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        saveToken(null);
        setUser(null);
      } else {
        toast.error("Failed to fetch user data");
      }
    } finally {
      setLoadingUser(false);
    }
  }, [saveToken]);

  const fetchUserChats = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/chat/get", {
        headers: { Authorization: authHeader(localStorage.getItem("token")) },
      });

      if (!data.success) {
        toast.error(data.message);
        return;
      }

      if (data.chats.length === 0) {
        // A user with no chats gets an empty one so they can start typing.
        const { data: created } = await axios.post("/api/chat/create", null, {
          headers: { Authorization: authHeader(localStorage.getItem("token")) },
        });

        if (created.success && created.chat) {
          setChats([created.chat]);
          setSelectedChat(created.chat);
        }
        return;
      }

      setChats(data.chats);

      /*
       * Keep the chat the user is looking at selected across refreshes of the
       * list; only fall back to the newest chat when it is gone.
       */
      setSelectedChat((current) => {
        const stillExists =
          current && data.chats.find((chat) => chat._id === current._id);
        return stillExists || data.chats[0];
      });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  }, []);

  const createNewChat = useCallback(async () => {
    try {
      if (!user) return toast("Please login to create a new chat");

      const { data } = await axios.post("/api/chat/create", null, {
        headers: { Authorization: authHeader(localStorage.getItem("token")) },
      });

      if (!data.success) {
        toast.error(data.message);
        return;
      }

      navigate("/");
      await fetchUserChats();

      if (data.chat) {
        setSelectedChat(data.chat);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  }, [user, navigate, fetchUserChats]);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  /*
   * Load chats once per signed-in account. This used to depend on the whole
   * user object, which is replaced on sign-in, on the profile refresh that
   * follows, and on every credit update - so right after sign-up two loads
   * ran in parallel, each saw "no chats" and each created one.
   */
  const userId = user?._id;
  useEffect(() => {
    if (userId) {
      fetchUserChats();
    } else {
      setChats([]);
      setSelectedChat(null);
    }
  }, [userId, fetchUserChats]);

  // Re-runs on login and logout, not just on the first render.
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common.Authorization = authHeader(token);
      fetchUser();
    } else {
      setUser(null);
      setLoadingUser(false);
    }
  }, [token, fetchUser]);

  const value = {
    navigate,
    user,
    setUser,
    chats,
    setChats,
    selectedChat,
    setSelectedChat,
    theme,
    setTheme,
    token,
    setToken: saveToken,
    saveToken,
    logout,
    syncCredits,
    createNewChat,
    loadingUser,
    fetchUser,
    fetchUserChats,
    axios,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

/*
 * Co-locating the hook with the provider is the convention this project
 * already uses across every component, so Fast Refresh is opted out here
 * rather than splitting the context into a second file.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useAppContext = () => useContext(AppContext);
