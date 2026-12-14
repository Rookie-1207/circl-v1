import path from "node:path";
import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import helmet from "helmet";
import rateLimit, { MemoryStore, type RateLimitInfo } from "express-rate-limit";
import compression from "compression";
import router from "./routes";
import { logger } from "./lib/logger";
import { errorHandler } from "./middlewares/error-handler";

const app: Express = express();

// Trust the first proxy hop (Replit / Railway / Vercel all sit behind one).
// Required for rate-limiter to see real client IPs, not proxy IPs.
app.set("trust proxy", process.env.CIRCL_PROXY_HOPS === "1" ? 1 : false);

// ── Security headers (Helmet) ─────────────────────────────────────────────────

// crossOriginResourcePolicy set to cross-origin so browser clients can read responses.
app.use(
  helmet({
    contentSecurityPolicy: process.env.CIRCL_WEB_DIR
      ? {
          directives: {
            "connect-src": [
              "'self'",
              new URL(process.env.SUPABASE_URL!).origin,
            ],
            "img-src": ["'self'", "data:", "https:"],
            "upgrade-insecure-requests":
              process.env.NODE_ENV === "production" ? [] : null,
          },
        }
      : false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// ── CORS ──────────────────────────────────────────────────────────────────────
// In production set CORS_ORIGIN to a comma-separated list of allowed origins,
// e.g. "https://circl.app,https://www.circl.app".
// In development all origins are allowed.
const allowedOrigins = (process.env["CORS_ORIGIN"] ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: process.env["NODE_ENV"] === "production" ? allowedOrigins : true,
    credentials: false,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// ── Request logging ───────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    // Strip query strings and response bodies from logs to avoid leaking PII.
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  }),
);

// ── Compression ───────────────────────────────────────────────────────────────
app.use(compression());

// ── Rate limiting ─────────────────────────────────────────────────────────────
// Charge unsuccessful authentication and in-flight work to the network.
// Verified students have separate quotas after authentication.
const attempts = new MemoryStore();
const limiter = rateLimit({
  store: attempts,
  windowMs: 15 * 60 * 1000,
  limit: 500,
  identifier: "unauthenticated",

  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
  skip: (req) => ["/healthz", "/readyz"].includes(req.path),
});
app.use(
  "/api",
  (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  },
  limiter,
  (req, res, next) => {
    const info = (req as typeof req & { rateLimit?: RateLimitInfo }).rateLimit;
    if (info) res.locals.releaseAttempt = () => attempts.decrement(info.key);
    next();
  },
);

// ── Body parsing ──────────────────────────────────────────────────────────────
// Explicit 1 MB limit prevents oversized-body DoS.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// ── Root-level health check ───────────────────────────────────────────────────
// Replit's autoscale probe strips the artifact path prefix ("/api") before
// forwarding to the container, so the container receives GET /healthz, not
// GET /api/healthz. We expose it at both paths so the probe works in every
// environment (direct container access keeps /api/healthz; proxy strips it).
app.get("/healthz", (_req, res) => {
  res.json({ status: "ok" });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api", router);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Unknown endpoint" });
});
if (process.env.CIRCL_WEB_DIR) {
  const root = path.resolve(process.env.CIRCL_WEB_DIR);
  app.use(
    "/assets",
    express.static(path.join(root, "assets"), {
      immutable: true,
      maxAge: "1y",
    }),
  );
  app.use(express.static(root));
  app.get("/{*path}", (_req, res) =>
    res.sendFile(path.join(root, "index.html")),
  );
}

// ── Global error handler (must be registered last) ───────────────────────────
app.use(errorHandler);

export default app;
