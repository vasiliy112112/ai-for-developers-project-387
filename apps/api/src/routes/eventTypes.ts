import type { FastifyInstance } from "fastify";
import { ApiHttpError } from "../errors.js";
import type { RouteHandlers } from "../generated/fastify.gen.js";
import { zCreateEventTypeBody } from "../generated/zod.gen.js";
import type { Store } from "../store.js";
import { parseInput } from "../validation.js";

const eventTypeLabels = {
  id: "Идентификатор",
  title: "Название",
  description: "Описание",
  durationMinutes: "Длительность",
};

export function registerEventTypeRoutes(app: FastifyInstance, store: Store): void {
  const listEventTypes: RouteHandlers["listEventTypes"] = async (_request, reply) =>
    reply.code(200).send({ items: store.listEventTypes() });

  const createEventType: RouteHandlers["createEventType"] = async (request, reply) => {
    const input = parseInput(zCreateEventTypeBody, request.body, eventTypeLabels, [
      "title",
      "description",
    ]);
    const eventType = {
      id: input.id,
      title: input.title,
      description: input.description,
      durationMinutes: input.durationMinutes,
    };
    if (!store.addEventType(eventType)) {
      throw new ApiHttpError(
        "EVENT_TYPE_EXISTS",
        `Тип встречи с идентификатором «${eventType.id}» уже существует.`,
      );
    }
    return reply.code(201).send(eventType);
  };

  app.get("/api/event-types", listEventTypes);
  app.post("/api/event-types", createEventType);
}
