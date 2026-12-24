/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from "@playwright/test";

// The server clock is frozen at 2026-12-23 12:00 Moscow time (playwright.config.ts),
// so the booking window is 2026-12-24 … 2027-01-06. Each test uses its own event types
// and its own day, so tests do not depend on each other or on their order.

const unique = () => Math.random().toString(36).slice(2, 8);

async function createEventType(page: Page, id: string, title: string, duration: number) {
  await page.goto("/owner/event-types");
  await page.getByRole("textbox", { name: "Идентификатор" }).fill(id);
  await page.getByRole("textbox", { name: "Название" }).fill(title);
  await page.getByRole("textbox", { name: "Описание" }).fill(`Описание ${title}`);
  await page.getByRole("textbox", { name: "Длительность, минут" }).fill(String(duration));
  await page.getByRole("button", { name: "Создать тип встречи" }).click();
  await expect(page.getByText(`«${title}» уже виден гостям в каталоге.`)).toBeVisible();
}

/** Chips hide the native radio; click its visible label like a user and confirm the choice. */
async function choose(group: Locator, name: string, label = name) {
  await group.getByText(label, { exact: true }).click();
  await expect(group.getByRole("radio", { name })).toBeChecked();
}

async function fillGuest(page: Page, name: string, email: string) {
  await page.getByRole("textbox", { name: "Имя" }).fill(name);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
}

/** The text itself, not only its box, ends before the right edge of the screen. */
async function expectInsideScreen(text: Locator) {
  await expect(text).toBeVisible();
  const overflow = await text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect().right - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
}

test("owner creates types, guest books with a topic, owner sees the meeting", async ({ page }) => {
  const suffix = unique();
  const long = `Разбор ${suffix}`;
  const short = `Знакомство ${suffix}`;
  await createEventType(page, `review-${suffix}`, long, 60);
  await createEventType(page, `intro-${suffix}`, short, 30);

  await page.goto("/");
  await page.getByRole("link", { name: "Записаться на звонок" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Выберите тип встречи" })).toBeVisible();
  const card = page.getByRole("listitem").filter({ hasText: long });
  await expect(card).toContainText("1 ч");
  await card.getByRole("link", { name: `Выбрать время: ${long}` }).click();

  await expect(page.getByRole("heading", { level: 1, name: long })).toBeVisible();
  await expect(
    page.getByRole("radiogroup", { name: "Выберите день" }).getByRole("radio"),
  ).toHaveCount(14);
  await choose(
    page.getByRole("radiogroup", { name: "Выберите день" }),
    "пятница, 25 декабря 2026 г.",
    "пт, 25 дек.",
  );
  const slots = page.getByRole("radiogroup", { name: /Свободное время/ });
  await expect(page.getByText(/по московскому времени \(Europe\/Moscow\)/)).toBeVisible();
  await choose(slots, "10:00");
  await expect(page.getByText("Выбрано: пятница, 25 декабря 2026 г., 10:00–11:00.")).toBeVisible();

  const guest = `Гость ${suffix}`;
  await fillGuest(page, guest, `guest-${suffix}@example.test`);
  await page.getByRole("textbox", { name: "Тема разговора" }).fill(`Обсудить проект ${suffix}`);
  await page.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByText("Запись подтверждена")).toBeVisible();
  await expect(page.getByText("пятница, 25 декабря 2026 г., 10:00–11:00")).toBeVisible();
  await expect(page.getByText(`Обсудить проект ${suffix}`, { exact: true })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Владельцу" })
    .getByRole("link", { name: "Предстоящие встречи" })
    .click();
  const meeting = page
    .getByRole("list", { name: "Предстоящие встречи" })
    .getByRole("listitem")
    .filter({ hasText: guest });
  await expect(meeting).toContainText("пятница, 25 декабря 2026 г., 10:00–11:00");
  await expect(meeting).toContainText(long);
  await expect(meeting).toContainText(`guest-${suffix}@example.test`);
  await expect(
    meeting.getByText(`Тема разговора: Обсудить проект ${suffix}`, { exact: true }),
  ).toBeVisible();

  // The booked hour is no longer offered for the other type on that day.
  await page.goto(`/book/intro-${suffix}?date=2026-12-25`);
  const shortSlots = page.getByRole("radiogroup", { name: /Свободное время/ });
  await expect(shortSlots.getByRole("radio", { name: "11:00" })).toHaveCount(1);
  await expect(shortSlots.getByRole("radio", { name: "10:00" })).toHaveCount(0);
  await expect(shortSlots.getByRole("radio", { name: "10:30" })).toHaveCount(0);
});

test("a stale selected slot is rejected with a clear conflict and fresh slots", async ({
  page,
}) => {
  const suffix = unique();
  await createEventType(page, `long-${suffix}`, `Час ${suffix}`, 60);
  await createEventType(page, `half-${suffix}`, `Полчаса ${suffix}`, 30);

  await page.goto(`/book/half-${suffix}?date=2026-12-28`);
  await choose(page.getByRole("radiogroup", { name: /Свободное время/ }), "10:30");
  await fillGuest(page, `Анна ${suffix}`, `anna-${suffix}@example.test`);

  // Another guest books an overlapping hour of the other type through the real API meanwhile.
  const other = await page.request.post("/api/bookings", {
    data: {
      eventTypeId: `long-${suffix}`,
      startAt: "2026-12-28T10:00:00+03:00",
      guestName: `Борис ${suffix}`,
      guestEmail: `boris-${suffix}@example.test`,
    },
  });
  expect(other.status()).toBe(201);

  await page.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("alert")).toContainText("Это время уже занято");
  const slots = page.getByRole("radiogroup", { name: /Свободное время/ });
  await expect(slots.getByRole("radio", { name: "11:00" })).toHaveCount(1);
  await expect(slots.getByRole("radio", { name: "10:30" })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Имя" })).toHaveCount(0);

  // The entered data is kept: choose the adjacent slot and book it.
  await choose(slots, "11:00");
  await expect(page.getByRole("textbox", { name: "Имя" })).toHaveValue(`Анна ${suffix}`);
  await page.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByText("Запись подтверждена")).toBeVisible();
});

test("a booking without a topic shows no topic line to the guest or the owner", async ({
  page,
}) => {
  const suffix = unique();
  await createEventType(page, `plain-${suffix}`, `Без темы ${suffix}`, 30);

  await page.goto(`/book/plain-${suffix}?date=2026-12-29`);
  await choose(page.getByRole("radiogroup", { name: /Свободное время/ }), "09:00");
  const guest = `Гость ${suffix}`;
  await fillGuest(page, guest, `plain-${suffix}@example.test`);
  await page.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByText("Запись подтверждена")).toBeVisible();
  await expect(page.getByText("Тема разговора")).toHaveCount(0);

  await page.goto("/owner/bookings");
  const meeting = page
    .getByRole("list", { name: "Предстоящие встречи" })
    .getByRole("listitem")
    .filter({ hasText: guest });
  await expect(meeting).toContainText(`plain-${suffix}@example.test`);
  await expect(meeting).not.toContainText("Тема разговора");
});

test("a long topic without spaces stays readable on a narrow screen", async ({ page }) => {
  const suffix = unique();
  await createEventType(page, `narrow-${suffix}`, `Узкий экран ${suffix}`, 30);
  await page.setViewportSize({ width: 375, height: 800 });
  const topic = `https://example.test/${suffix}/`.padEnd(120, "x");

  await page.goto(`/book/narrow-${suffix}?date=2026-12-30`);
  await choose(page.getByRole("radiogroup", { name: /Свободное время/ }), "09:00");
  await fillGuest(page, `Гость ${suffix}`, `narrow-${suffix}@example.test`);
  await page.getByRole("textbox", { name: "Тема разговора" }).fill(topic);
  await page.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByText("Запись подтверждена")).toBeVisible();
  await expectInsideScreen(page.getByText(topic, { exact: true }));

  await page.goto("/owner/bookings");
  await expectInsideScreen(page.getByText(`Тема разговора: ${topic}`, { exact: true }));
});

for (const [path, heading] of [
  ["/book", "Выберите тип встречи"],
  ["/owner/event-types", "Типы встреч"],
  ["/owner/bookings", "Предстоящие встречи"],
] as const) {
  test(`nested client route ${path} loads directly from the server`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  });
}
