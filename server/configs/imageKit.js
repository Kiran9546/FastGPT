import ImageKit from "imagekit";
import { config } from "./env.js";

// The private key stays on the server; the browser only ever sees file URLs.
const imagekit = new ImageKit({
  publicKey: config.imageKit.publicKey,
  privateKey: config.imageKit.privateKey,
  urlEndpoint: config.imageKit.urlEndpoint,
});

export default imagekit;
