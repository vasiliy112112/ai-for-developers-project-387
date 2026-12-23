import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createStore } from "../../api/src/store";
import { useRealApi } from "./apiServer";
import { renderApp } from "./renderApp";

const NOW = Date.parse("2026-12-23T12:00:00+03:00");
const fixedClock = () => NOW;

function storeWithTypes() {
  const store = createStore();
  store.addEventType({ id: "long", title: "Разбор", description: "Час", durationMinutes: 60 });
  store.addEventType({ id: "short", title: "Знакомство", description: "", durationMinutes: 30 });
  return store;
}

describe("Guest picks a free slot (UI → SDK → real API)", () => {
  it("goes from the catalog to the calendar, picks a day and a slot", async () => {
    await useRealApi({ store: storeWithTypes(), now: fixedClock });
    const { user } = renderApp("/book");

    await user.click(await screen.findByRole("link", { name: "Выбрать время: Разбор" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Разбор" })).toBeDefined();
    const days = screen.getByRole("radiogroup", { name: "Выберите день" });
    const dayOptions = within(days).getAllByRole("radio");
    expect(dayOptions).toHaveLength(14);
    expect(dayOptions[0]?.getAttribute("aria-label")).toBe("четверг, 24 декабря 2026 г.");
    expect(dayOptions[13]?.getAttribute("aria-label")).toBe("среда, 6 января 2027 г.");

    await user.click(dayOptions[0]!);

    const slots = await screen.findByRole("radiogroup", { name: /Свободное время/ });
    const slotOptions = within(slots).getAllByRole("radio");
    expect(slotOptions).toHaveLength(17);
    expect(screen.getByText(/по московскому времени \(Europe\/Moscow\)/)).toBeDefined();

    await user.click(within(slots).getByRole("radio", { name: "09:00" }));

    expect((within(slots).getByRole("radio", { name: "09:00" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(screen.getByText("Выбрано: четверг, 24 декабря 2026 г., 09:00–10:00.")).toBeDefined();
  });

  it("hides time booked by another type and says when a day has no free time", async () => {
    const store = storeWithTypes();
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Гость",
      guestEmail: "guest@example.test",
      start: Date.parse("2026-12-24T09:00:00+03:00"),
      end: Date.parse("2026-12-24T18:00:00+03:00"),
    });
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Гость",
      guestEmail: "guest@example.test",
      start: Date.parse("2026-12-25T10:00:00+03:00"),
      end: Date.parse("2026-12-25T11:00:00+03:00"),
    });
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");

    expect(await screen.findByText(/свободного времени нет/)).toBeDefined();

    await user.click(screen.getByRole("radio", { name: "пятница, 25 декабря 2026 г." }));
    const slots = await screen.findByRole("radiogroup", { name: /Свободное время/ });
    const names = within(slots)
      .getAllByRole("radio")
      .map((radio) => radio.parentElement?.textContent);
    expect(names).toContain("09:30");
    expect(names).not.toContain("10:00");
    expect(names).not.toContain("10:30");
    expect(names).toContain("11:00");
  });

  it("keeps the chosen day in the address", async () => {
    await useRealApi({ store: storeWithTypes(), now: fixedClock });
    renderApp("/book/short?date=2027-01-06");

    const day = await screen.findByRole("radio", { name: "среда, 6 января 2027 г." });
    expect((day as HTMLInputElement).checked).toBe(true);
    expect(
      await screen.findByRole("heading", { name: /Свободное время, среда, 6 января/ }),
    ).toBeDefined();
  });

  it("explains an unknown event type", async () => {
    await useRealApi({ store: storeWithTypes(), now: fixedClock });
    renderApp("/book/missing");

    expect(await screen.findByRole("heading", { name: "Тип встречи не найден" })).toBeDefined();
  });
});
