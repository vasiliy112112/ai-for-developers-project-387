import type { FastifyInstance } from "fastify";
import { formatInZone, minutesToMs, startProblem } from "../domain/schedule.js";
import { ApiHttpError } from "../errors.js";
import type { RouteHandlers } from "../generated/fastify.gen.js";
import type { Booking } from "../generated/index.js";
import { zCreateBookingBody } from "../generated/zod.gen.js";
import type { Store, StoredBooking } from "../store.js";
import { parseInput } from "../validation.js";

const bookingLabels = {
  eventTypeId: "Тип встречи",
  startAt: "Начало встречи",
  guestName: "Имя",
  guestEmail: "Email",
  topic: "Тема разговора",
};

const LINE_BREAK = /[\r\n\u2028\u2029]/;

/** NEL (U+0085) is a line break too, but `trim()` does not know it: read it as LF. */
function normalizeNextLine(body: unknown): unknown {
  if (typeof body !== "object" || body === null || !("topic" in body)) return body;
  const { topic } = body;
  return typeof topic === "string" ? { ...body, topic: topic.replaceAll("\u0085", "\n") } : body;
}

/** Public representation: times in the owner's zone, type title joined (decision 05). */
function toBooking(stored: StoredBooking, store: Store): Booking {
  return {
    id: stored.id,
    eventTypeId: stored.eventTypeId,
    eventTypeTitle: store.findEventType(stored.eventTypeId)?.title ?? stored.eventTypeId,
    guestName: stored.guestName,
    guestEmail: stored.guestEmail,
    ...(stored.topic === undefined ? {} : { topic: stored.topic }),
    startAt: formatInZone(stored.start),
    endAt: formatInZone(stored.end),
  };
}

export function registerBookingRoutes(app: FastifyInstance, store: Store, now: () => number): void {
  const createBooking: RouteHandlers["createBooking"] = async (request, reply) => {
    const body = normalizeNextLine(request.body);
    const input = parseInput(zCreateBookingBody, body, bookingLabels, [
      "guestName",
      "guestEmail",
      "topic",
    ]);
    // Checked after trimming: line breaks around the topic are dropped like spaces.
    if (input.topic !== undefined && LINE_BREAK.test(input.topic)) {
      throw new ApiHttpError(
        "VALIDATION_ERROR",
        `Поле «${bookingLabels.topic}»: должна быть одной строкой, без переводов строки.`,
      );
    }
    const eventType = store.findEventType(input.eventTypeId);
    if (eventType === undefined) {
      throw new ApiHttpError("NOT_FOUND", "Такого типа встречи нет.");
    }
    const start = Date.parse(input.startAt);
    const problem = startProblem(start, eventType.durationMinutes, now());
    if (problem !== null) {
      throw new ApiHttpError("VALIDATION_ERROR", problem);
    }
    const stored = store.tryAddBooking({
      eventTypeId: eventType.id,
      guestName: input.guestName,
      guestEmail: input.guestEmail,
      // An empty topic after trimming means there is no topic.
      ...(input.topic ? { topic: input.topic } : {}),
      start,
      end: start + minutesToMs(eventType.durationMinutes),
    });
    if (stored === null) {
      throw new ApiHttpError(
        "SLOT_CONFLICT",
        "Это время уже занято. Выберите другой свободный слот.",
      );
    }
    return reply.code(201).send(toBooking(stored, store));
  };

  const listBookings: RouteHandlers["listBookings"] = async (_request, reply) => {
    const current = now();
    const items = store
      .listBookings()
      .filter((booking) => booking.start > current)
      .toSorted((a, b) => a.start - b.start)
      .map((booking) => toBooking(booking, store));
    return reply.code(200).send({ items });
  };

  app.get("/api/bookings", listBookings);
  app.post("/api/bookings", createBooking);
}
