import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { migrate } from "../scripts/migrateDb.js";

const { GridFSBucket, Long, MongoClient } = mongoose.mongo;
let mongo;
let client;

before(async () => {
  mongo = await MongoMemoryServer.create();
  client = await MongoClient.connect(mongo.getUri());
});
after(async () => {
  await client?.close();
  await mongo?.stop();
});

test("copies documents and GridFS files, and refuses a target with data", async () => {
  const source = client.db("old");
  const target = client.db("ping");
  await source.collection("users").insertOne({ name: "A", big: Long.fromNumber(5), at: new Date(0) });
  const bytes = crypto.randomBytes(700_000);
  const upload = new GridFSBucket(source, { bucketName: "uploads" }).openUploadStream("a.bin");
  await new Promise((resolve, reject) => upload.on("finish", resolve).on("error", reject).end(bytes));

  const copied = await migrate(mongo.getUri("old"), mongo.getUri("ping"));
  assert.deepEqual(copied, { users: 1, "uploads.files": 1, "uploads.chunks": 3 });

  const [user] = await target.collection("users").aggregate([{ $set: { type: { $type: "$big" } } }]).toArray();
  assert.equal(user.type, "long");
  assert.deepEqual(user.at, new Date(0));

  const parts = [];
  const bucket = new GridFSBucket(target, { bucketName: "uploads" });
  for await (const part of bucket.openDownloadStream(upload.id)) parts.push(part);
  assert.ok(Buffer.concat(parts).equals(bytes));

  await assert.rejects(migrate(mongo.getUri("old"), mongo.getUri("ping")), /already has data/);
});
