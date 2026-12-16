// Copies every collection, GridFS files included, from one MongoDB database to
// another. The source is only read. The target must be empty.
//
//   SOURCE_URI="mongodb+srv://.../old" TARGET_URI="mongodb+srv://.../ping" pnpm db:migrate
//
// Indexes are not copied: the server builds its own when it starts.
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";

const { MongoClient } = mongoose.mongo;
const MAX_BATCH_BYTES = 8 * 1024 * 1024;
const MAX_BATCH_DOCS = 500;
// Keep the exact BSON number types instead of converting them to JS numbers
const EXACT = { promoteValues: false };

const copyCollection = async (source, target) => {
  let batch = [];
  let bytes = 0;
  const flush = async () => {
    if (batch.length) await target.insertMany(batch);
    batch = [];
    bytes = 0;
  };
  for await (const doc of source.find({}, EXACT)) {
    batch.push(doc);
    bytes += mongoose.mongo.BSON.calculateObjectSize(doc);
    if (bytes >= MAX_BATCH_BYTES || batch.length >= MAX_BATCH_DOCS) await flush();
  }
  await flush();

  const [expected, actual] = await Promise.all([source.countDocuments(), target.countDocuments()]);
  if (expected !== actual) {
    throw new Error(`${source.collectionName}: copied ${actual} of ${expected} documents`);
  }
  return actual;
};

export const migrate = async (sourceUri, targetUri) => {
  const from = new MongoClient(sourceUri);
  const to = new MongoClient(targetUri);
  try {
    await Promise.all([from.connect(), to.connect()]);
    const source = from.db();
    const target = to.db();
    for (const db of [source, target]) {
      if (db.databaseName === "test") throw new Error("Put the database name in both URIs, e.g. .../ping");
    }
    for (const { name } of await target.listCollections().toArray()) {
      if (name.startsWith("system.")) continue;
      if (await target.collection(name).findOne()) {
        throw new Error(`Target "${target.databaseName}" already has data in "${name}"`);
      }
    }

    const copied = {};
    for (const { name, type } of await source.listCollections().toArray()) {
      if (type !== "collection" || name.startsWith("system.")) continue;
      copied[name] = await copyCollection(source.collection(name), target.collection(name));
      console.log(`${name}: ${copied[name]}`);
    }
    return copied;
  } finally {
    await Promise.all([from.close(), to.close()]);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { SOURCE_URI, TARGET_URI } = process.env;
  if (!SOURCE_URI || !TARGET_URI) {
    console.error("Set SOURCE_URI and TARGET_URI");
    process.exit(1);
  }
  migrate(SOURCE_URI, TARGET_URI).then(
    () => console.log("Done"),
    (err) => {
      console.error(`Migration failed: ${err.message}`);
      process.exit(1);
    }
  );
}
