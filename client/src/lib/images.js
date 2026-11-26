// Generated images are served by ImageKit over https; anything else is not
// used as an image source.
export const isSafeImageUrl = (url) =>
  typeof url === "string" && url.startsWith("https://");

// ImageKit sends the file as a download when this parameter is present.
export const downloadUrl = (url) =>
  `${url}${url.includes("?") ? "&" : "?"}ik-attachment=true`;
