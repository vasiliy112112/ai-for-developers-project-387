import type { FastifyInstance } from "fastify";
import {
  availableSlots,
  bookingWindow,
  formatInZone,
  isInWindow,
  OWNER_TIME_ZONE,
} from "../domain/schedule.js";
import { ApiHttpError } from "../errors.js";
import type { RouteHandlers } from "../generated/fastify.gen.js";
import { zListSlotsPath, zListSlotsQuery } from "../generated/zod.gen.js";
import type { Store } from "../store.js";
import { parseInput } from "../validation.js";

export function registerScheduleRoutes(
  app: FastifyInstance,
  store: Store,
  now: () => number,
): void {
  const getBookingWindow: RouteHandlers["getBookingWindow"] = async (_request, reply) =>
    reply.code(200).send(bookingWindow(now()));

  const listSlots: RouteHandlers["listSlots"] = async (request, reply) => {
    const { id } = parseInput(zListSlotsPath, request.params, { id: "Тип встречи" });
    const { date } = parseInput(zListSlotsQuery, request.query, { date: "Дата" });
    const eventType = store.findEventType(id);
    if (eventType === undefined) {
      throw new ApiHttpError("NOT_FOUND", "Такого типа встречи нет.");
    }
    const current = now();
    if (!isInWindow(date, current)) {
      const window = bookingWindow(current);
      throw new ApiHttpError(
        "VALIDATION_ERROR",
        `Дата вне окна записи: доступны даты с ${window.firstDate} по ${window.lastDate}.`,
      );
    }
    const slots = availableSlots(date, eventType.durationMinutes, store.listBookings(), current);
    return reply.code(200).send({
      date,
      timeZone: OWNER_TIME_ZONE,
      slots: slots.map((slot) => ({
        startAt: formatInZone(slot.start),
        endAt: formatInZone(slot.end),
      })),
    });
  };

  app.get("/api/booking-window", getBookingWindow);
  app.get("/api/event-types/:id/slots", listSlots);
}
