import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { ApiHttpError } from "./errors.js";
import type { RouteHandlers } from "./generated/fastify.gen.js";
import { registerBookingRoutes } from "./routes/bookings.js";
import { registerEventTypeRoutes } from "./routes/eventTypes.js";
import { registerScheduleRoutes } from "./routes/schedule.js";
import { createStore, type Store } from "./store.js";

export interface AppOptions {
  fastify?: FastifyServerOptions;
  /** Injected clock in epoch milliseconds (decision 07); system time by default. */
  now?: () => number;
  store?: Store;
  /** Directory with the built UI (apps/web/dist); served with SPA fallback when set. */
  webDist?: string;
}

const getHealth: RouteHandlers["getHealth"] = async (_request, reply) =>
  reply.code(200).send({ status: "ok" });

export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify(options.fastify);
  const store = options.store ?? createStore();

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiHttpError) {
      return reply.code(error.statusCode).send(error.toBody());
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode !== undefined && statusCode >= 400 && statusCode < 500) {
      return reply.code(400).send({ code: "VALIDATION_ERROR", message: "Некорректный запрос." });
    }
    request.log.error(error);
    const internal = new ApiHttpError(
      "INTERNAL_ERROR",
      "Внутренняя ошибка сервера. Попробуйте позже.",
    );
    return reply.code(internal.statusCode).send(internal.toBody());
  });

  const { webDist } = options;
  if (webDist !== undefined) {
    void app.register(fastifyStatic, { root: webDist, wildcard: false, index: false });
  }

  app.setNotFoundHandler((request, reply) => {
    // Decide by the path only: "/api?x=1" is still an API request.
    const [pathname = ""] = request.url.split("?", 1);
    const isApi = pathname === "/api" || pathname.startsWith("/api/");
    if (
      webDist !== undefined &&
      !isApi &&
      (request.method === "GET" || request.method === "HEAD")
    ) {
      // Client-side routes (/book, /owner/bookings, …) are rendered by the SPA.
      return reply.type("text/html").sendFile("index.html");
    }
    return reply.code(404).send({ code: "NOT_FOUND", message: "Ресурс не найден." });
  });

  app.get("/api/health", getHealth);

  const now = options.now ?? (() => Date.now());

  registerEventTypeRoutes(app, store);
  registerScheduleRoutes(app, store, now);
  registerBookingRoutes(app, store, now);

  return app;
}
