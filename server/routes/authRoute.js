import express from "express";
import { join } from "../controllers/authController.js";

const router = express.Router();

router.post("/join", join);

export default router;
