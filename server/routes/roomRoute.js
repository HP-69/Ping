import express from "express";
import { listRooms } from "../services/rooms.js";

const router = express.Router();

// Public: the join screen shows it to people who are not in any room yet
router.get("/", async (req, res) => {
  res.json(await listRooms());
});

export default router;
