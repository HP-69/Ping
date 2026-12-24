import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";

// Values that .env.example files have shipped with: anyone can read them on GitHub
const EXAMPLE_SECRETS = [
  "ping_dev_jwt_secret_key_minimum_32_chars_replace_in_prod",
  "your_high_entropy_jwt_secret_key_minimum_32_characters",
];
const jwtSecret = process.env.JWT_SECRET?.trim();
if (isProduction && (!jwtSecret || EXAMPLE_SECRETS.includes(jwtSecret))) {
  throw new Error("Set JWT_SECRET to your own value in production, e.g. from: openssl rand -base64 32");
}

const list = (value) =>
  (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
if (process.env.TURN_URL) {
  iceServers.push({
    urls: list(process.env.TURN_URL),
    username: process.env.TURN_USERNAME || "",
    credential: process.env.TURN_CREDENTIAL || "",
  });
}

// MONGO_URI and ALLOWED_ORIGINS are the names from earlier versions.
// Browsers send origins without a trailing slash, so one copied from the address bar is dropped.
const origins = list(process.env.CLIENT_ORIGIN || process.env.ALLOWED_ORIGINS).map((o) =>
  o.replace(/\/+$/, "")
);

const env = {
  isProduction,
  port: parseInt(process.env.PORT, 10) || 5001,
  mongoUri: process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ping",
  jwtSecret: jwtSecret || "ping_jwt_secret_dev_key",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  maxFileSize: (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 2048) * 1024 * 1024,
  allowedOrigins: origins.length
    ? origins
    : [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://localhost:5001",
      ],
  iceServers,
};

export const corsOrigin = (origin, callback) => {
  if (
    !origin ||
    !isProduction ||
    env.allowedOrigins.includes("*") ||
    env.allowedOrigins.includes(origin)
  ) {
    return callback(null, true);
  }
  return callback(null, false);
};

export default env;
