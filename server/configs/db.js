import mongoose from "mongoose";
import { config } from "./env.js";

/*
 * sanitizeFilter wraps any `$`-prefixed key that reaches a query filter from
 * user input, so a body like { "chatId": { "$ne": null } } cannot turn into a
 * query operator. strictQuery drops filter keys that are not in the schema.
 */
mongoose.set("sanitizeFilter", true);
mongoose.set("strictQuery", true);

const connectDB = async () => {
  mongoose.connection.on("connected", () => console.log("Database connected"));
  mongoose.connection.on("disconnected", () =>
    console.warn("Database disconnected - the driver will keep retrying"),
  );
  mongoose.connection.on("reconnected", () =>
    console.log("Database reconnected"),
  );
  mongoose.connection.on("error", (error) =>
    // The message never contains the connection string.
    console.error("Database error:", error.message),
  );

  /*
   * The database was previously selected by appending "/fastgpt" to the URI.
   * dbName selects the same database without string-building the URI, so a
   * URI that carries query options keeps working.
   */
  await mongoose.connect(config.mongoUri, {
    dbName: "fastgpt",
    serverSelectionTimeoutMS: 10000,
  });
};

export default connectDB;
