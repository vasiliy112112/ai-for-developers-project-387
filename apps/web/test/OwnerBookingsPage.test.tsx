import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createStore } from "../../api/src/store";
import { useRealApi } from "./apiServer";
import { renderApp } from "./renderApp";

const NOW = Date.parse("2026-12-23T12:00:00+03:00");

describe("Owner sees upcoming meetings (UI → SDK → real API)", () => {
  it("lists bookings of all types by start with type, time, zone and guest", async () => {
    const store = createStore();
    store.addEventType({ id: "long", title: "Разбор", description: "", durationMinutes: 60 });
    store.addEventType({ id: "short", title: "Знакомство", description: "", durationMinutes: 30 });
    store.tryAddBooking({
      eventTypeId: "short",
      guestName: "Борис",
      guestEmail: "boris@example.test",
      start: Date.parse("2026-12-25T09:00:00+03:00"),
      end: Date.parse("2026-12-25T09:30:00+03:00"),
    });
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Анна",
      guestEmail: "anna@example.test",
      start: Date.parse("2026-12-24T10:00:00+03:00"),
      end: Date.parse("2026-12-24T11:00:00+03:00"),
    });
    await useRealApi({ store, now: () => NOW });

    renderApp("/owner/bookings");

    const list = await screen.findByRole("list", { name: "Предстоящие встречи" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain("четверг, 24 декабря 2026 г., 10:00–11:00");
    expect(items[0]?.textContent).toContain("Анна");
    expect(items[0]?.textContent).toContain("Разбор");
    expect(within(items[0]!).getByRole("link", { name: "anna@example.test" })).toBeDefined();
    expect(items[1]?.textContent).toContain("Знакомство");
    expect(items[1]?.textContent).toContain("Борис");
    expect(screen.getByText(/по московскому времени \(Europe\/Moscow\)/)).toBeDefined();
  });

  it("shows the conversation topic on its own line under the guest, only when given", async () => {
    const store = createStore();
    store.addEventType({ id: "long", title: "Разбор", description: "", durationMinutes: 60 });
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Борис",
      guestEmail: "boris@example.test",
      start: Date.parse("2026-12-25T10:00:00+03:00"),
      end: Date.parse("2026-12-25T11:00:00+03:00"),
    });
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Анна",
      guestEmail: "anna@example.test",
      topic: "Обсудить <b>проект</b>",
      start: Date.parse("2026-12-24T10:00:00+03:00"),
      end: Date.parse("2026-12-24T11:00:00+03:00"),
    });
    await useRealApi({ store, now: () => NOW });

    renderApp("/owner/bookings");

    const list = await screen.findByRole("list", { name: "Предстоящие встречи" });
    const [withTopic, withoutTopic] = within(list).getAllByRole("listitem");
    const topic = within(withTopic!).getByText("Тема разговора: Обсудить <b>проект</b>");
    const guest = within(withTopic!).getByRole("link", { name: "anna@example.test" });
    expect(guest.parentElement?.nextElementSibling).toBe(topic);
    expect(withoutTopic?.textContent).toContain("Борис");
    expect(withoutTopic?.textContent).not.toContain("Тема разговора");
  });

  it("explains when there are no upcoming meetings", async () => {
    await useRealApi({ now: () => NOW });

    renderApp("/owner/bookings");

    expect(await screen.findByText("Предстоящих встреч пока нет.")).toBeDefined();
  });
});
