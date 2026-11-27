import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import moment from "moment";
import toast from "react-hot-toast";
import Menu from "./ui/Menu";
import {
  CloseIcon,
  DiamondIcon,
  GalleryIcon,
  LogoutIcon,
  MoonIcon,
  MoreIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  SidebarIcon,
  SunIcon,
  TrashIcon,
} from "./fx/Icons";

// Matches the .chat-row.is-removing transition in index.css.
const REMOVE_ANIMATION_MS = 240;

const chatLabel = (chat) =>
  chat.name === "New Chat" && chat.messages.length > 0
    ? chat.messages[0].content
    : chat.name;

/* Pinned first, then by recency the way people think about it. */
const groupChats = (chats) => {
  const startOfToday = moment().startOf("day");
  const pinned = { label: "Pinned", items: [] };
  const groups = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Previous 7 days", items: [] },
    { label: "Previous 30 days", items: [] },
    { label: "Older", items: [] },
  ];
  for (const chat of chats) {
    if (chat.pinned) {
      pinned.items.push(chat);
      continue;
    }
    const days = startOfToday.diff(
      moment(chat.updatedAt).startOf("day"),
      "days",
    );
    const index =
      days <= 0 ? 0 : days === 1 ? 1 : days <= 7 ? 2 : days <= 30 ? 3 : 4;
    groups[index].items.push(chat);
  }
  pinned.items.sort(
    (a, b) => new Date(b.pinnedAt || 0) - new Date(a.pinnedAt || 0),
  );
  return [pinned, ...groups].filter((group) => group.items.length);
};

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "Cmd" : "Ctrl";

/* One conversation row: open, rename inline, pin, or delete with confirmation. */
const ChatRow = ({
  chat,
  active,
  index,
  removing,
  onOpen,
  onRename,
  onPin,
  onDelete,
}) => {
  const [mode, setMode] = useState("idle"); // idle | renaming | confirming
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  // Escape must cancel, but removing the input also fires blur (which saves).
  const cancelledRef = useRef(false);

  const startRename = () => {
    cancelledRef.current = false;
    setDraft(chatLabel(chat));
    setMode("renaming");
  };

  const cancelRename = () => {
    cancelledRef.current = true;
    setMode("idle");
  };

  const saveRename = async () => {
    if (cancelledRef.current) return;
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name || name === chatLabel(chat)) return setMode("idle");
    setBusy(true);
    const ok = await onRename(chat, name);
    setBusy(false);
    if (ok) setMode("idle");
  };

  const confirmDelete = async (event) => {
    event.stopPropagation();
    setBusy(true);
    const ok = await onDelete(chat);
    if (!ok) {
      setBusy(false);
      setMode("idle");
    }
  };

  if (mode === "renaming") {
    return (
      <li className="chat-row" style={{ "--i": index }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveRename();
          }}
          className="bg-ws-accent-soft flex h-9 items-center gap-1 rounded-lg pr-1 pl-1.5"
        >
          <input
            autoFocus
            value={draft}
            maxLength={120}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                cancelRename();
              }
            }}
            onBlur={() => !busy && saveRename()}
            aria-label="Conversation name"
            className="border-brand/40 bg-ws-raised h-7 min-w-0 flex-1 rounded-md border px-2 text-[13px] outline-none"
          />
          {busy && (
            <span className="spinner text-ws-muted mx-1 !h-3.5 !w-3.5" />
          )}
        </form>
      </li>
    );
  }

  return (
    <li
      className={`chat-row ${removing ? "is-removing" : ""}`}
      style={{ "--i": index }}
    >
      <div>
        {/*
         * The title and the options menu are sibling buttons, not one inside
         * the other, so each has its own clear name for screen readers.
         */}
        <div
          data-active={active}
          className={`group relative flex h-9 items-center gap-1 rounded-lg pr-1 transition-colors ${
            active
              ? "bg-ws-accent-soft text-ws-text"
              : "hover:bg-ws-accent-soft/70"
          }`}
        >
          <span className="chat-row-indicator" aria-hidden="true" />
          <button
            type="button"
            aria-current={active ? "true" : undefined}
            title={chatLabel(chat)}
            disabled={mode !== "idle"}
            onClick={() => onOpen(chat)}
            onKeyDown={(e) => {
              if (e.key === "F2") {
                e.preventDefault();
                startRename();
              } else if (e.key === "Delete") {
                e.preventDefault();
                setMode("confirming");
              }
            }}
            className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg pl-2.5 text-left outline-offset-[-2px] disabled:cursor-default"
          >
            {chat.pinned && (
              <PinIcon size={13} className="text-ws-accent shrink-0" />
            )}
            <span className="min-w-0 flex-1 truncate text-[13px]">
              {chatLabel(chat)}
            </span>
          </button>

          {mode === "confirming" ? (
            <div className="animate-fade-in flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={confirmDelete}
                disabled={busy}
                className="flex h-7 cursor-pointer items-center rounded-md bg-red-500 px-2 text-[11px] font-medium text-white transition-colors hover:bg-red-600 disabled:opacity-70"
              >
                {busy ? <span className="spinner !h-3 !w-3" /> : "Delete"}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMode("idle");
                }}
                disabled={busy}
                aria-label="Cancel delete"
                className="icon-btn h-7 w-7"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          ) : (
            <Menu
              label={`Options for "${chatLabel(chat)}"`}
              buttonClassName={`icon-btn h-7 w-7 shrink-0 focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100 ${
                active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
              items={[
                {
                  label: chat.pinned ? "Unpin" : "Pin to top",
                  icon: PinIcon,
                  onSelect: () => onPin(chat),
                },
                { label: "Rename", icon: PencilIcon, onSelect: startRename },
                {
                  label: "Delete",
                  icon: TrashIcon,
                  danger: true,
                  onSelect: () => setMode("confirming"),
                },
              ]}
            >
              <MoreIcon size={16} />
            </Menu>
          )}
        </div>
      </div>
    </li>
  );
};

const Sidebar = ({
  isMenuOpen,
  setIsMenuOpen,
  collapsed,
  onToggleCollapsed,
}) => {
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
    logout,
  } = useAppContext();
  const { pathname } = useLocation();

  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const handleNewChat = async () => {
    if (creating) return;
    setCreating(true);
    try {
      await createNewChat();
      setIsMenuOpen(false);
    } finally {
      setCreating(false);
    }
  };

  // Ctrl/Cmd + Shift + O starts a new chat from anywhere in the workspace.
  useEffect(() => {
    const onKey = (e) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "o"
      ) {
        e.preventDefault();
        document.getElementById("new-chat-button")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Applies a change to one chat in the list and, if open, in the chat view.
  const patchChat = (chatId, change) => {
    setChats((prev) =>
      prev.map((c) => (c._id === chatId ? { ...c, ...change } : c)),
    );
    if (selectedChat?._id === chatId)
      setSelectedChat((prev) => (prev ? { ...prev, ...change } : prev));
  };

  const renameChat = async (chat, name) => {
    try {
      const { data } = await axios.post("/api/chat/rename", {
        chatId: chat._id,
        name,
      });
      patchChat(chat._id, { name: data.chat.name });
      return true;
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't rename the conversation",
      );
      return false;
    }
  };

  const pinChat = async (chat) => {
    try {
      const { data } = await axios.post("/api/chat/pin", {
        chatId: chat._id,
        pinned: !chat.pinned,
      });
      patchChat(chat._id, {
        pinned: data.chat.pinned,
        pinnedAt: data.chat.pinnedAt,
      });
      toast.success(data.chat.pinned ? "Pinned to the top" : "Unpinned");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Couldn't update the conversation",
      );
    }
  };

  const deleteChat = async (chat) => {
    try {
      const { data } = await axios.post("/api/chat/delete", {
        chatId: chat._id,
      });

      // The server has deleted it; let the row fold away, then drop it.
      setRemovingId(chat._id);
      await new Promise((resolve) => setTimeout(resolve, REMOVE_ANIMATION_MS));

      setChats((prev) => prev.filter((c) => c._id !== chat._id));
      if (selectedChat?._id === chat._id) setSelectedChat(null);
      setRemovingId(null);
      await fetchUserChats();
      toast.success(data.message || "Chat deleted");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete chat");
      return false;
    }
  };

  const groups = useMemo(() => {
    const query = search.trim().toLowerCase();
    const visible = query
      ? chats.filter((chat) => chatLabel(chat).toLowerCase().includes(query))
      : chats;
    return groupChats(visible);
  }, [chats, search]);

  const openChat = (chat) => {
    navigate("/");
    setSelectedChat(chat);
    setIsMenuOpen(false);
  };

  const go = (path) => {
    navigate(path);
    setIsMenuOpen(false);
  };

  const initial = user?.name?.trim()?.[0]?.toUpperCase() || "?";
  const lowCredits = !user?.isMaster && (user?.credits ?? 0) < 2;

  const navItem = (path, Icon, label, extra) => {
    const active = pathname === path;
    return (
      <button
        type="button"
        onClick={() => go(path)}
        aria-current={active ? "page" : undefined}
        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
          active
            ? "bg-ws-accent-soft text-ws-text"
            : "text-ws-muted hover:bg-ws-accent-soft hover:text-ws-text"
        }`}
      >
        <Icon size={16} className="shrink-0" />
        <span className="flex-1">{label}</span>
        {extra}
      </button>
    );
  };

  return (
    /*
     * Open/closed states (desktop collapse and the mobile drawer) live in
     * .sidebar-shell in index.css, so position, slide and visibility are
     * controlled in one place.
     */
    <aside
      aria-label="Sidebar"
      data-collapsed={collapsed}
      data-open={isMenuOpen}
      inert={collapsed && !isMenuOpen}
      className="sidebar-shell border-ws-line bg-ws-surface max-md:bg-ws-raised md:animate-sidebar-in z-30 flex h-dvh shrink-0 flex-col overflow-y-auto overscroll-contain border-r"
    >
      <div className="flex flex-col gap-3 p-3 pb-2">
        <div className="flex h-10 items-center justify-between px-1.5">
          <img
            src={theme === "dark" ? assets.logo_full : assets.logo_full_dark}
            alt="FastGPT"
            className="h-7 w-auto"
          />
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Hide sidebar"
            data-tip={`Hide sidebar (${MOD}+B)`}
            data-tip-pos="bottom"
            className="icon-btn hidden h-9 w-9 md:grid"
          >
            <SidebarIcon size={18} />
          </button>
          <button
            type="button"
            onClick={() => setIsMenuOpen(false)}
            aria-label="Close menu"
            className="icon-btn h-9 w-9 md:hidden"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <button
          id="new-chat-button"
          type="button"
          onClick={handleNewChat}
          disabled={creating}
          className="border-ws-line-strong bg-ws-raised hover:border-brand/40 flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium shadow-[var(--hl),var(--e1)] transition-all active:scale-[0.99] disabled:opacity-60"
        >
          {creating ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <PlusIcon size={16} />
          )}
          <span className="flex-1 text-left">New chat</span>
          <kbd className="border-ws-line text-ws-muted hidden rounded border px-1.5 font-sans text-[10px] font-normal md:inline">
            {MOD} Shift O
          </kbd>
        </button>

        <label className="border-ws-line bg-ws-raised/70 text-ws-muted focus-within:border-brand/45 flex h-9 items-center gap-2 rounded-lg border px-2.5 transition-colors">
          <SearchIcon size={15} />
          <input
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setSearch("")}
            value={search}
            type="search"
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="text-ws-text placeholder:text-ws-muted w-full flex-1 bg-transparent text-[13px] outline-none"
          />
        </label>
      </div>

      {/* Conversations */}
      <nav
        aria-label="Conversations"
        className="min-h-28 flex-1 overflow-y-auto px-2 pb-2"
      >
        {groups.map((group) => (
          <div key={group.label} className="mt-3 first:mt-1">
            <p className="text-ws-muted flex items-center gap-1.5 px-2.5 pb-1 text-[11px] font-medium">
              {group.label}
            </p>
            <ul>
              {group.items.map((chat, index) => (
                <ChatRow
                  key={chat._id}
                  chat={chat}
                  index={index}
                  active={selectedChat?._id === chat._id && pathname === "/"}
                  removing={removingId === chat._id}
                  onOpen={openChat}
                  onRename={renameChat}
                  onPin={pinChat}
                  onDelete={deleteChat}
                />
              ))}
            </ul>
          </div>
        ))}

        {chats.length > 0 && groups.length === 0 && (
          <p className="text-ws-muted mt-3 px-2.5 text-xs">
            No conversations match "{search.trim()}".
          </p>
        )}
        {chats.length === 0 && (
          <div className="mt-2 space-y-1.5 px-1" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="shimmer h-8 rounded-lg" />
            ))}
          </div>
        )}
      </nav>

      <div className="border-ws-line flex flex-col gap-0.5 border-t p-2">
        {navItem("/community", GalleryIcon, "Images")}
        {navItem(
          "/credits",
          DiamondIcon,
          "Credits",
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
              lowCredits
                ? "bg-amber-400/15 text-amber-600 dark:text-amber-300"
                : "bg-ws-accent-soft text-ws-muted"
            }`}
          >
            {user?.isMaster ? "Unlimited" : (user?.credits ?? 0)}
          </span>,
        )}
        {navItem("/account", SettingsIcon, "Account")}

        <div className="text-ws-muted flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm">
          <span className="flex items-center gap-2.5">
            <span className="relative grid h-4 w-4 place-items-center">
              <SunIcon
                size={16}
                className={`ease-out-expo absolute transition-all duration-500 ${
                  theme === "dark" ? "translate-y-3 rotate-90 opacity-0" : ""
                }`}
              />
              <MoonIcon
                size={16}
                className={`ease-out-expo absolute transition-all duration-500 ${
                  theme === "dark" ? "" : "-translate-y-3 -rotate-90 opacity-0"
                }`}
              />
            </span>
            Dark mode
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={theme === "dark"}
            aria-label="Dark mode"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="switch"
          />
        </div>

        {/* Account */}
        <div className="border-ws-line bg-ws-raised mt-1 flex items-center gap-2.5 rounded-lg border p-2">
          <span className="from-brand to-brand-blue grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br text-sm font-semibold text-white">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{user?.name}</p>
            <p className="text-ws-muted truncate text-[11px]">
              {user?.isMaster ? "Master account" : user?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Log out"
            data-tip="Log out"
            data-tip-pos="end"
            className="icon-btn h-8 w-8 shrink-0 hover:!text-red-500"
          >
            <LogoutIcon size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
