import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createStore } from "../../api/src/store";
import { useRealApi } from "./apiServer";
import { renderApp } from "./renderApp";

const NOW = Date.parse("2026-12-23T12:00:00+03:00");
const fixedClock = () => NOW;

function storeWithTypes() {
  const store = createStore();
  store.addEventType({ id: "long", title: "Разбор", description: "", durationMinutes: 60 });
  store.addEventType({ id: "short", title: "Знакомство", description: "", durationMinutes: 30 });
  return store;
}

async function chooseSlot(user: ReturnType<typeof renderApp>["user"], time: string) {
  const slots = await screen.findByRole("radiogroup", { name: /Свободное время/ });
  await user.click(within(slots).getByRole("radio", { name: time }));
}

async function chooseSlotAndFillGuest(user: ReturnType<typeof renderApp>["user"], time: string) {
  await chooseSlot(user, time);
  await user.type(screen.getByRole("textbox", { name: /Имя/ }), "Анна");
  await user.type(screen.getByRole("textbox", { name: /Email/ }), "anna@example.test");
}

describe("Guest books a slot (UI → SDK → real API)", () => {
  it("books the chosen slot and shows the confirmation", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/long?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "10:00");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(screen.getByRole("heading", { level: 1, name: "Разбор" })).toBeDefined();
    const details = screen.getByText(/10:00–/).textContent ?? "";
    expect(details).toContain("четверг, 24 декабря 2026 г., 10:00–11:00");
    expect(details).toContain("по московскому времени (Europe/Moscow)");
    expect(screen.getByText("Анна, anna@example.test")).toBeDefined();
    expect(store.listBookings()).toHaveLength(1);
  });

  it("hints that the conversation topic is optional and limited", async () => {
    await useRealApi({ store: storeWithTypes(), now: fixedClock });
    const { user } = renderApp("/book/long?date=2026-12-24");

    await chooseSlot(user, "10:00");

    expect(
      screen.getByRole("textbox", {
        name: "Тема разговора",
        description: "Необязательно, до 120 символов",
      }),
    ).toBeDefined();
  });

  it("sends the trimmed conversation topic and shows it on the confirmation", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/long?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "10:00");
    await user.type(screen.getByRole("textbox", { name: "Тема разговора" }), "  Обсудить проект  ");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(screen.getByText("Тема разговора")).toBeDefined();
    expect(screen.getByText("Обсудить проект")).toBeDefined();
    expect(store.listBookings()[0]?.topic).toBe("Обсудить проект");
  });

  it("books with a blank topic as before, without a topic on the confirmation", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/long?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "10:00");
    await user.type(screen.getByRole("textbox", { name: "Тема разговора" }), "   ");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(screen.queryByText("Тема разговора")).toBeNull();
    expect(store.listBookings()).toHaveLength(1);
    expect(store.listBookings()[0]).not.toHaveProperty("topic");
  });

  it("books with a topic of exactly 120 characters after trimming", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");
    const characters = "😀".repeat(120);

    await chooseSlotAndFillGuest(user, "09:00");
    await user.click(screen.getByRole("textbox", { name: "Тема разговора" }));
    await user.paste(`  ${characters}  `);
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(store.listBookings()[0]?.topic).toBe(characters);
  });

  it("does not count next lines around the topic towards the limit", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");
    const characters = "т".repeat(120);

    await chooseSlotAndFillGuest(user, "09:00");
    await user.click(screen.getByRole("textbox", { name: "Тема разговора" }));
    await user.paste(`\u0085${characters}\u0085`);
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(store.listBookings()[0]?.topic).toBe(characters);
  });

  it("shows a field error for a topic over 120 characters without calling the API", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "09:00");
    const topic = screen.getByRole("textbox", { name: "Тема разговора" });
    await user.click(topic);
    await user.paste("т".repeat(121));
    const request = vi.spyOn(globalThis, "fetch");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(topic.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Не длиннее 120 символов.")).toBeDefined();
    expect(request).not.toHaveBeenCalled();
    request.mockRestore();
  });

  it("keeps the conversation topic after a conflict", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "10:30");
    await user.type(screen.getByRole("textbox", { name: "Тема разговора" }), "Обсудить проект");
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Борис",
      guestEmail: "boris@example.test",
      start: Date.parse("2026-12-24T10:00:00+03:00"),
      end: Date.parse("2026-12-24T11:00:00+03:00"),
    });
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Это время уже занято");
    expect(store.listBookings()).toHaveLength(1);
    const slots = await screen.findByRole("radiogroup", { name: /Свободное время/ });
    expect(within(slots).queryByRole("radio", { name: "10:30" })).toBeNull();
    await user.click(within(slots).getByRole("radio", { name: "11:00" }));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Тема разговора" }).value).toBe(
      "Обсудить проект",
    );
  });

  it("validates the guest form before calling the API", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");

    await chooseSlot(user, "09:00");
    await user.type(screen.getByRole("textbox", { name: /Email/ }), "anna");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    const name = screen.getByRole("textbox", { name: /Имя/ });
    const email = screen.getByRole("textbox", { name: /Email/ });
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Укажите имя.")).toBeDefined();
    expect(screen.getByText("Укажите email в формате name@example.com.")).toBeDefined();
    expect(store.listBookings()).toHaveLength(0);
  });

  it("on a conflict explains it, refreshes the slots and keeps the entered data", async () => {
    const store = storeWithTypes();
    await useRealApi({ store, now: fixedClock });
    const { user } = renderApp("/book/short?date=2026-12-24");

    await chooseSlotAndFillGuest(user, "10:30");
    // Someone else books an overlapping 60-minute meeting of another type meanwhile.
    store.tryAddBooking({
      eventTypeId: "long",
      guestName: "Борис",
      guestEmail: "boris@example.test",
      start: Date.parse("2026-12-24T10:00:00+03:00"),
      end: Date.parse("2026-12-24T11:00:00+03:00"),
    });
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Это время уже занято");
    expect(alert.textContent).toContain("Список свободного времени обновлён");
    const slots = await screen.findByRole("radiogroup", { name: /Свободное время/ });
    const times = within(slots)
      .getAllByRole("radio")
      .map((radio) => radio.parentElement?.textContent);
    expect(times).not.toContain("10:30");
    expect(times).not.toContain("10:00");
    expect(times).toContain("11:00");

    await user.click(within(slots).getByRole("radio", { name: "11:00" }));
    expect((screen.getByRole("textbox", { name: /Имя/ }) as HTMLInputElement).value).toBe("Анна");
    expect((screen.getByRole("textbox", { name: /Email/ }) as HTMLInputElement).value).toBe(
      "anna@example.test",
    );
    await user.click(screen.getByRole("button", { name: "Записаться" }));
    expect(await screen.findByText("Запись подтверждена")).toBeDefined();
    expect(store.listBookings()).toHaveLength(2);
  });
});
