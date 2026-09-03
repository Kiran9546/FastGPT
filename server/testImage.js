/*
 * Manual smoke test for the image pipeline.
 *
 * Run with:  node testImage.js "a boy climbing a mountain staircase"
 *
 * The app does NOT generate images with Gemini - it uses ImageKit's
 * "ik-genimg" transformation and then uploads the result to the media
 * library. This script exercises exactly that path so a broken ImageKit
 * configuration can be diagnosed without going through the UI.
 */
import "dotenv/config";
import axios from "axios";
import fs from "fs";
import imagekit from "./configs/imageKit.js";

const prompt =
  process.argv[2] || "A boy is climbing a beautiful mountain staircase";

const testImage = async () => {
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT?.replace(/\/$/, "");

  if (!endpoint) {
    console.error("IMAGEKIT_URL_ENDPOINT is not configured in .env");
    return;
  }

  const url =
    `${endpoint}/ik-genimg-prompt-${encodeURIComponent(prompt.trim())}` +
    `/fastgpt/${Date.now()}.png?tr=w-800,h-800`;

  console.log("Prompt:", prompt);
  console.log("Requesting:", url);

  try {
    for (let attempt = 1; attempt <= 30; attempt++) {
      const response = await axios.get(url, {
        responseType: "arraybuffer",
        validateStatus: () => true,
        timeout: 30000,
      });

      const contentType = response.headers["content-type"];
      const intermediate = response.headers["is-intermediate-response"];

      console.log(
        `Attempt ${attempt}/30 - status ${response.status}, type ${contentType}`,
      );

      if (response.status >= 400) {
        console.error(
          "ImageKit error body:",
          Buffer.from(response.data).toString("utf8"),
        );
        return;
      }

      if (intermediate === "true") {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        continue;
      }

      if (contentType?.startsWith("image/")) {
        fs.writeFileSync("test-generated-image.png", Buffer.from(response.data));
        console.log("Image saved as test-generated-image.png");

        const upload = await imagekit.upload({
          file:
            `data:${contentType};base64,` +
            Buffer.from(response.data).toString("base64"),
          fileName: `${Date.now()}.png`,
          folder: "fastgpt",
        });

        console.log("Uploaded to media library:", upload.url);
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 3000));
    }

    console.error("Timed out waiting for the generated image.");
  } catch (error) {
    console.error("Image generation test failed:");
    console.error(error.message);
  }
};

testImage();
