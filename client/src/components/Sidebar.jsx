import React, { useState } from "react";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import moment from "moment";
import toast from "react-hot-toast";

const Sidebar = ({ isMenuOpen, setIsMenuOpen }) => {
  const {
    chats,
    selectedChat,
    setSelectedChat,
    theme,
    setTheme,
    user,
    navigate,
    createNewChat,
    axios,
    setChats,
    fetchUserChats,
    token,
    logout,
  } = useAppContext();

  const [search, setSearch] = useState("");

  const deleteChat = async (e, chatId) => {
    // Without this the click also selects the chat that is being deleted.
    e.stopPropagation();

    const confirmed = window.confirm(
      "Are you sure you want to delete this chat?",
    );
    if (!confirmed) return;

    try {
      const { data } = await axios.post(
        "/api/chat/delete",
        { chatId },
        { headers: { Authorization: token } },
      );

      if (data.success) {
        setChats((prev) => prev.filter((chat) => chat._id !== chatId));
        if (selectedChat?._id === chatId) {
          setSelectedChat(null);
        }
        await fetchUserChats();
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete chat");
    }
  };

  const chatLabel = (chat) =>
    chat.messages.length > 0 ? chat.messages[0].content : chat.name;

  const visibleChats = chats.filter((chat) =>
    chatLabel(chat).toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div
      className={`z-10 flex h-screen min-w-72 flex-col overflow-hidden border-r border-[#80609E]/30 from-[#242124]/30 to-[#000000]/30 p-5 backdrop-blur-3xl transition-all duration-500 max-md:absolute max-md:left-0 max-md:bg-white dark:bg-gradient-to-b max-md:dark:bg-[#1b1420] ${
        !isMenuOpen && "max-md:-translate-x-full"
      }`}
    >
      <div className="flex-1 overflow-y-auto pr-1">
        {/* Logo */}
        <img
          src={theme === "dark" ? assets.logo_full : assets.logo_full_dark}
          alt="FastGPT"
          className="w-full max-w-48"
        />

        {/* New Chat Button */}
        <button
          onClick={createNewChat}
          className="mt-10 flex w-full cursor-pointer items-center justify-center rounded-md bg-gradient-to-r from-[#A456F7] to-[#3D81F6] py-2 text-sm text-white transition-opacity hover:opacity-90"
        >
          <span className="mr-2 text-xl">+</span> New Chat
        </button>

        {/* Search conversations */}
        <div className="mt-4 flex items-center gap-2 rounded-md border border-gray-400 p-3 dark:border-white/20">
          <img
            src={assets.search_icon}
            className="w-4 not-dark:invert"
            alt=""
          />
          <input
            onChange={(e) => setSearch(e.target.value)}
            value={search}
            type="text"
            placeholder="Search conversations"
            className="w-full flex-1 bg-transparent text-xs outline-none placeholder:text-gray-400"
          />
        </div>

        {/* Recent Chats */}
        {chats.length > 0 && <p className="mt-4 text-sm">Recent Chats</p>}

        <div className="mt-2 flex flex-col gap-1.5">
          {visibleChats.map((chat) => (
            <div
              onClick={() => {
                navigate("/");
                setSelectedChat(chat);
                setIsMenuOpen(false);
              }}
              key={chat._id}
              className={`group flex cursor-pointer items-center justify-between rounded-md border px-3 py-2 transition-colors ${
                selectedChat?._id === chat._id
                  ? "border-purple-400 bg-purple-100/70 dark:border-[#80609F]/60 dark:bg-[#57317C]/40"
                  : "border-gray-300 hover:bg-gray-100 dark:border-[#80609F]/15 dark:bg-[#57317C]/10 dark:hover:bg-[#57317C]/25"
              }`}
            >
              <div className="min-w-0">
                <p className="max-w-[180px] truncate text-sm">
                  {chatLabel(chat)}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-[#B1A6C0]">
                  {moment(chat.updatedAt).fromNow()}
                </p>
              </div>
              <img
                onClick={(e) => deleteChat(e, chat._id)}
                src={assets.bin_icon}
                className="hidden w-4 shrink-0 cursor-pointer not-dark:invert group-hover:block"
                alt="Delete chat"
              />
            </div>
          ))}

          {chats.length > 0 && visibleChats.length === 0 && (
            <p className="mt-2 text-xs text-gray-500 dark:text-[#B1A6C0]">
              No conversations match your search.
            </p>
          )}
        </div>

        {/* Community images */}
        <div
          onClick={() => {
            navigate("/community");
            setIsMenuOpen(false);
          }}
          className="mt-4 flex cursor-pointer items-center gap-2 rounded-md border border-gray-300 p-3 transition-all hover:scale-[1.03] dark:border-white/15"
        >
          <img
            src={assets.gallery_icon}
            className="w-4.5 not-dark:invert"
            alt=""
          />
          <div className="flex flex-col text-sm">
            <p>Community Images</p>
          </div>
        </div>

        {/* Credit Purchase Option */}
        <div
          onClick={() => {
            navigate("/credits");
            setIsMenuOpen(false);
          }}
          className="mt-4 flex cursor-pointer items-center gap-2 rounded-md border border-gray-300 p-3 transition-all hover:scale-[1.03] dark:border-white/15"
        >
          <img src={assets.diamond_icon} className="w-4.5 dark:invert" alt="" />
          <div className="flex flex-col text-sm">
            <p>Credits : {user?.isMaster ? "Unlimited" : (user?.credits ?? 0)}</p>
            <p className="text-xs text-gray-400">
              {user?.isMaster
                ? "Master account - no purchase needed"
                : "Purchase credits to use FastGPT"}
            </p>
          </div>
        </div>

        {/* Dark mode toggle */}
        <div className="mt-4 flex w-full items-center justify-between rounded-md border border-gray-300 p-3 dark:border-white/15">
          <div className="flex items-center gap-2 text-sm">
            <img
              src={assets.theme_icon}
              className="w-4 not-dark:invert"
              alt=""
            />
            <p>Dark Mode</p>
          </div>

          <label className="relative ml-auto inline-flex cursor-pointer">
            <input
              onChange={() => setTheme(theme === "dark" ? "light" : "dark")}
              type="checkbox"
              className="peer sr-only"
              checked={theme === "dark"}
            />
            <div className="h-5 w-10 rounded-full bg-gray-400 transition-all peer-checked:bg-purple-600"></div>
            <span className="absolute top-1 left-1 h-3 w-3 rounded-full bg-white transition-transform peer-checked:translate-x-5"></span>
          </label>
        </div>
      </div>

      <div className="pt-3">
        {/* Account */}
        <div className="group flex items-center gap-3 rounded-md border border-gray-300 p-3 dark:border-white/15">
          <img src={assets.user_icon} className="w-7 rounded-full" alt="" />
          <p className="dark:text-primary flex-1 truncate text-sm">
            {user ? user.name : "Login your account"}
          </p>
          {user?.isMaster && (
            <span className="shrink-0 rounded-full bg-gradient-to-r from-[#A456F7] to-[#3D81F6] px-2 py-0.5 text-[10px] font-medium text-white">
              MASTER
            </span>
          )}
          {user && (
            <img
              onClick={logout}
              src={assets.logout_icon}
              className="hidden h-5 cursor-pointer not-dark:invert group-hover:block"
              alt="Log out"
            />
          )}
        </div>
      </div>

      <img
        onClick={() => setIsMenuOpen(false)}
        src={assets.close_icon}
        className="absolute top-3 right-3 h-5 w-5 cursor-pointer not-dark:invert md:hidden"
        alt="Close menu"
      />
    </div>
  );
};

export default Sidebar;
