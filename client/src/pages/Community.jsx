import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import moment from "moment";
import { useAppContext } from "../context/AppContext";
import Tilt from "../components/fx/Tilt";
import Reveal from "../components/fx/Reveal";
import { downloadUrl, isSafeImageUrl } from "../lib/images";
import {
  ChatIcon,
  DownloadIcon,
  ExternalIcon,
  GlobeIcon,
  ImageIcon,
  LockIcon,
  TrashIcon,
} from "../components/fx/Icons";

/*
 * Images: the public community gallery plus "Your images", the user's own
 * generated images. "Your images" is derived from the chats already loaded
 * for this account; every change (publish, delete) is verified for
 * ownership on the server.
 */

const PAGE_SIZE = 24;

const ImageCard = ({ src, alt, footer, delay }) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <Reveal delay={delay}>
      <Tilt
        max={5}
        className="group border-ws-line bg-ws-raised h-full overflow-hidden rounded-2xl border shadow-[var(--hl),var(--e1)]"
      >
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${alt} - open full size`}
          className={`relative block aspect-square overflow-hidden ${loaded ? "" : "shimmer"}`}
        >
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            className={`ease-out-expo block h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] ${
              loaded ? "img-develop" : "opacity-0"
            }`}
          />
          <span className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-lg bg-black/50 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 [@media(hover:none)]:hidden">
            <ExternalIcon size={15} />
          </span>
        </a>
        {footer}
      </Tilt>
    </Reveal>
  );
};

const GridSkeleton = () => (
  <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 2xl:grid-cols-4">
    {Array.from({ length: 8 }, (_, i) => (
      <div key={i} className="shimmer aspect-square rounded-2xl" />
    ))}
  </div>
);

const EmptyState = ({ title, body, action }) => (
  <div className="animate-fade-up mx-auto mt-16 flex max-w-sm flex-col items-center text-center">
    <span className="bg-ws-accent-soft text-ws-accent grid h-12 w-12 place-items-center rounded-xl">
      <ImageIcon size={22} />
    </span>
    <p className="mt-4 font-medium">{title}</p>
    <p className="text-ws-muted mt-1.5 text-sm">{body}</p>
    {action}
  </div>
);

const IconAction = ({
  label,
  onClick,
  href,
  download,
  danger,
  children,
  disabled,
}) => {
  const className = `grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-ws-muted transition-colors disabled:opacity-50 ${
    danger
      ? "hover:bg-red-500/10 hover:text-red-500"
      : "hover:bg-ws-accent-soft hover:text-ws-text"
  }`;
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        title={label}
        className={className}
        {...(download ? { download: "" } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={className}
      disabled={disabled}
    >
      {children}
    </button>
  );
};

const MyImageFooter = ({
  item,
  onOpenChat,
  onTogglePublish,
  onDelete,
  busy,
}) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="animate-fade-in flex items-center justify-between gap-2 px-3 py-2">
        <span className="text-ws-muted text-xs">Delete this image?</span>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={busy}
            className="hover:bg-ws-accent-soft h-7 cursor-pointer rounded-md px-2 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md bg-red-500 px-2 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-70"
          >
            {busy && <span className="spinner !h-3 !w-3" />}
            Delete
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
      <span
        className="text-ws-muted flex min-w-0 items-center gap-1.5 text-[11px]"
        title={moment(item.timestamp).format("LLL")}
      >
        {item.isPublished ? (
          <GlobeIcon size={12} className="text-ws-accent shrink-0" />
        ) : (
          <LockIcon size={12} className="shrink-0" />
        )}
        <span className="truncate">
          {item.isPublished ? "Public" : "Private"}
        </span>
      </span>
      <div className="flex shrink-0 items-center">
        <IconAction label="Open the chat it came from" onClick={onOpenChat}>
          <ChatIcon size={14} />
        </IconAction>
        <IconAction
          label={
            item.isPublished ? "Remove from Community" : "Publish to Community"
          }
          onClick={onTogglePublish}
          disabled={busy}
        >
          {item.isPublished ? <LockIcon size={14} /> : <GlobeIcon size={14} />}
        </IconAction>
        <IconAction label="Download" href={downloadUrl(item.imageUrl)} download>
          <DownloadIcon size={14} />
        </IconAction>
        <IconAction
          label="Delete image"
          onClick={() => setConfirming(true)}
          danger
        >
          <TrashIcon size={14} />
        </IconAction>
      </div>
    </div>
  );
};

const Community = () => {
  const [images, setImages] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [tab, setTab] = useState("community");
  const [busyId, setBusyId] = useState(null);
  const { axios, chats, setChats, setSelectedChat, selectedChat, navigate } =
    useAppContext();

  const fetchPage = useCallback(
    async (nextPage) => {
      try {
        const { data } = await axios.get("/api/user/published-images", {
          params: { page: nextPage, limit: PAGE_SIZE },
        });
        const fresh = (data.images || []).filter((img) =>
          isSafeImageUrl(img.imageUrl),
        );
        setImages((prev) => (nextPage === 1 ? fresh : [...prev, ...fresh]));
        setPage(nextPage);
        setHasMore(Boolean(data.hasMore));
      } catch (error) {
        toast.error(
          error.response?.data?.message || "Couldn't load community images",
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [axios],
  );

  useEffect(() => {
    fetchPage(1);
  }, [fetchPage]);

  const myImages = useMemo(
    () =>
      chats
        .flatMap((chat) =>
          chat.messages
            .filter(
              (m) =>
                m.isImage &&
                m.role === "assistant" &&
                m._id &&
                isSafeImageUrl(m.content),
            )
            .map((m) => ({
              id: m._id,
              imageUrl: m.content,
              timestamp: m.timestamp,
              isPublished: m.isPublished,
              chat,
            })),
        )
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    [chats],
  );

  // Applies a change to one image message across the cached chats.
  const updateImage = (chatId, messageId, change) => {
    const apply = (chat) =>
      chat._id !== chatId
        ? chat
        : {
            ...chat,
            messages:
              change === "delete"
                ? chat.messages.filter((m) => m._id !== messageId)
                : chat.messages.map((m) =>
                    m._id === messageId ? { ...m, ...change } : m,
                  ),
          };
    setChats((prev) => prev.map(apply));
    if (selectedChat?._id === chatId)
      setSelectedChat((prev) => (prev ? apply(prev) : prev));
  };

  const togglePublish = async (item) => {
    setBusyId(item.id);
    try {
      const { data } = await axios.post("/api/message/image/publish", {
        chatId: item.chat._id,
        messageId: item.id,
        isPublished: !item.isPublished,
      });
      updateImage(item.chat._id, item.id, { isPublished: data.isPublished });
      toast.success(
        data.isPublished ? "Published to Community" : "Removed from Community",
      );
      fetchPage(1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Couldn't update the image");
    } finally {
      setBusyId(null);
    }
  };

  const deleteImage = async (item) => {
    setBusyId(item.id);
    try {
      await axios.post("/api/message/image/delete", {
        chatId: item.chat._id,
        messageId: item.id,
      });
      updateImage(item.chat._id, item.id, "delete");
      toast.success("Image deleted");
      if (item.isPublished) fetchPage(1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Couldn't delete the image");
    } finally {
      setBusyId(null);
    }
  };

  const openChat = (chat) => {
    setSelectedChat(chat);
    navigate("/");
  };

  const tabs = [
    { id: "community", label: "Community" },
    { id: "mine", label: "Your images", count: myImages.length },
  ];

  const generateAction = (
    <button
      type="button"
      onClick={() => navigate("/")}
      className="mt-5 h-9 cursor-pointer rounded-lg bg-[#7466f7] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6657ee]"
    >
      Generate an image
    </button>
  );

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl px-4 pt-16 pb-16 sm:px-6 md:pt-10 xl:px-12">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="animate-fade-up">
            <h1 className="text-2xl font-semibold tracking-tight">Images</h1>
            <p className="text-ws-muted mt-1 text-sm">
              {tab === "community"
                ? "Images people have chosen to share."
                : "Every image you've generated. Only you can see private ones."}
            </p>
          </div>

          <div
            className="seg animate-fade-up self-start sm:self-auto"
            role="tablist"
            aria-label="Image collections"
            style={{
              "--seg-index": tab === "mine" ? 1 : 0,
              animationDelay: "80ms",
            }}
          >
            <span className="seg-thumb" />
            {tabs.map(({ id, label, count }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className="!px-4 !py-1.5"
              >
                {label}
                {count !== undefined && (
                  <span className="text-ws-muted ml-1.5 text-[11px]">
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div key={tab} role="tabpanel">
          {tab === "community" &&
            (loading ? (
              <GridSkeleton />
            ) : images.length > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 2xl:grid-cols-4">
                  {images.map((item, index) => (
                    <ImageCard
                      key={`${item.imageUrl}-${index}`}
                      src={item.imageUrl}
                      alt={`Community artwork by ${item.userName || "Anonymous"}`}
                      delay={(index % 4) * 60}
                      footer={
                        <p className="text-ws-muted flex items-center gap-2 px-3 py-2.5 text-xs">
                          <span className="bg-ws-accent-soft text-ws-accent grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold">
                            {(item.userName || "A").trim()[0]?.toUpperCase()}
                          </span>
                          <span className="truncate">
                            {item.userName || "Anonymous"}
                          </span>
                        </p>
                      }
                    />
                  ))}
                </div>
                {hasMore && (
                  <div className="mt-8 flex justify-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => {
                        setLoadingMore(true);
                        fetchPage(page + 1);
                      }}
                      className="border-ws-line-strong bg-ws-raised hover:bg-ws-accent-soft flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm transition-colors disabled:opacity-60"
                    >
                      {loadingMore && (
                        <span className="spinner" aria-hidden="true" />
                      )}
                      Load more
                    </button>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                title="No images have been shared yet"
                body='Generate an image with "Publish to Community" turned on, or publish one from Your images.'
                action={generateAction}
              />
            ))}

          {tab === "mine" &&
            (myImages.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 2xl:grid-cols-4">
                {myImages.map((item, index) => (
                  <ImageCard
                    key={item.id}
                    src={item.imageUrl}
                    alt="Your generated artwork"
                    delay={(index % 4) * 60}
                    footer={
                      <MyImageFooter
                        item={item}
                        busy={busyId === item.id}
                        onOpenChat={() => openChat(item.chat)}
                        onTogglePublish={() => togglePublish(item)}
                        onDelete={() => deleteImage(item)}
                      />
                    }
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="You haven't generated any images yet"
                body="Switch the composer to Image mode and describe what you want. Every image you create is collected here."
                action={generateAction}
              />
            ))}
        </div>
      </div>
    </div>
  );
};

export default Community;
