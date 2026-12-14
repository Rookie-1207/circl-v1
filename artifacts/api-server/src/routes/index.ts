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
