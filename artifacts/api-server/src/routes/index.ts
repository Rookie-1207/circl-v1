import signalsRouter from "./signals";
import casesRouter from "./cases";
import rateLimit from "express-rate-limit";
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import connectionsRouter from "./connections";
import conversationsRouter from "./conversations";
import notificationsRouter from "./notifications";
import dashboardRouter from "./dashboard";
import activitiesRouter from "./activities";
import blocksRouter from "./blocks";
import reportsRouter from "./reports";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(requireAuth);
router.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 500,
    keyGenerator: (req) => "student-" + req.auth.userId,
    identifier: "student",
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later." },
  }),
);
// Per-subject write budgets stay independent of reads on shared campus Wi-Fi.
for (const [path, limit, identifier] of [
  ["/signals", 8, "signals"],
  ["/connections", 15, "invitations"],
  ["/conversations/:id/messages", 90, "messages"],
  ["/activities", 12, "hosting"],
] as const) {
  router.post(
    path,
    rateLimit({
      windowMs: 900000,
      limit,
      identifier,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      keyGenerator: (req) => identifier + "-" + req.auth.userId,
      message: { error: "Too many submissions. Try again in a few minutes." },
    }),
  );
}
router.use(signalsRouter);
router.use(casesRouter);
router.use(usersRouter);
router.use(connectionsRouter);
router.use(conversationsRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);
router.use(activitiesRouter);
router.use(blocksRouter);
router.use(reportsRouter);

export default router;
