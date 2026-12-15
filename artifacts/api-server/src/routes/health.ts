import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { pool } from "@workspace/db";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/readyz", async (_req, res) => {
  try {
    await pool.query(
      "select muted_notifications, discoverable from users limit 0",
    );
    if (
      process.env.NODE_ENV === "production" &&
      !process.env.CIRCL_CAMPUS?.trim()
    )
      throw Error();
    await pool.query(
      "select duration_minutes, instant from activities limit 0",
    );
    await pool.query("select subject_id,priority from reports limit 0");
    await pool.query("select state from case_decisions limit 0");
    await pool.query("select activity_id from notifications limit 0");
    await pool.query(
      "select owner, starts, ends, audience from signals limit 0",
    );
    await pool.query("select signal_id from connections limit 0");
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});
export default router;
