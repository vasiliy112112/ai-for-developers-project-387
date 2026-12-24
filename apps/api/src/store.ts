import { overlaps, type Interval } from "./domain/schedule.js";
import type { EventType } from "./generated/index.js";

export interface StoredBooking extends Interval {
  id: string;
  eventTypeId: string;
  guestName: string;
  guestEmail: string;
  topic?: string;
}

type NewBooking = Omit<StoredBooking, "id">;

/** In-memory storage of a single process. Data is lost on restart (decision 06). */
export interface Store {
  listEventTypes(): EventType[];
  findEventType(id: string): EventType | undefined;
  /** Returns false when the id is already taken. */
  addEventType(eventType: EventType): boolean;
  /** Bookings of every event type, in insertion order. */
  listBookings(): readonly StoredBooking[];
  /**
   * Re-checks overlap with bookings of every type and inserts in one synchronous step,
   * so two concurrent requests can never both succeed. Returns null on conflict.
   */
  tryAddBooking(booking: NewBooking): StoredBooking | null;
}

export function createStore(): Store {
  const eventTypes = new Map<string, EventType>();
  const bookings: StoredBooking[] = [];
  let nextBookingNumber = 1;

  return {
    listEventTypes: () => [...eventTypes.values()],
    findEventType: (id) => eventTypes.get(id),
    addEventType(eventType) {
      if (eventTypes.has(eventType.id)) {
        return false;
      }
      eventTypes.set(eventType.id, eventType);
      return true;
    },
    listBookings: () => bookings,
    tryAddBooking(booking) {
      // No await between this check and the push: the whole method is atomic in one process.
      if (bookings.some((existing) => overlaps(existing, booking))) {
        return null;
      }
      const stored = { ...booking, id: `bk-${String(nextBookingNumber++)}` };
      bookings.push(stored);
      return stored;
    },
  };
}
