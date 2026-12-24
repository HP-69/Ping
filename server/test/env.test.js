import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

const url = new URL("../config/env.js", import.meta.url).href;
// Every name is set, if only to nothing, so that a real .env is never picked up
const load = (vars) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", `const { default: env } = await import("${url}"); console.log("\\n" + JSON.stringify(env));`],
      {
        env: { PATH: process.env.PATH, NODE_ENV: "", JWT_SECRET: "", MONGODB_URI: "", MONGO_URI: "", CLIENT_ORIGIN: "", ALLOWED_ORIGINS: "", ...vars },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }
    ).trim().split("\n").at(-1)
  );

test("settings are read under their current and their earlier names", () => {
  const now = load({ MONGODB_URI: "mongodb://new/ping", MONGO_URI: "mongodb://old/ping", CLIENT_ORIGIN: "https://a.example/, https://b.example" });
  assert.equal(now.mongoUri, "mongodb://new/ping");
  assert.deepEqual(now.allowedOrigins, ["https://a.example", "https://b.example"]);
  const earlier = load({ MONGO_URI: "mongodb://old/ping", ALLOWED_ORIGINS: "https://c.example" });
  assert.equal(earlier.mongoUri, "mongodb://old/ping");
  assert.deepEqual(earlier.allowedOrigins, ["https://c.example"]);
});

test("production refuses to start with a missing or published secret", () => {
  const start = (JWT_SECRET) => () => load({ NODE_ENV: "production", JWT_SECRET });
  assert.throws(start(""), /JWT_SECRET/);
  assert.throws(start("ping_dev_jwt_secret_key_minimum_32_chars_replace_in_prod"), /JWT_SECRET/);
  assert.equal(start("a-private-value")().jwtSecret, "a-private-value");
});
