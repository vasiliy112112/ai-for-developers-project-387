import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("home page", () => {
  it("explains the service and lists benefits", () => {
    renderApp("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Запишитесь на звонок за минуту" }),
    ).toBeDefined();
    const benefits = screen.getByRole("region", { name: "Почему это удобно" });
    expect(within(benefits).getAllByRole("listitem")).toHaveLength(3);
  });

  it("navigates to the booking page from the CTA", async () => {
    const { user } = renderApp("/");

    const cta = screen.getByRole("link", { name: "Записаться на звонок" });
    expect(cta.getAttribute("href")).toBe("/book");

    await user.click(cta);

    expect(screen.getByRole("heading", { level: 1, name: "Выберите тип встречи" })).toBeDefined();
    expect(screen.queryByRole("link", { name: "Записаться на звонок" })).toBeNull();
  });
});

describe("owner navigation", () => {
  it.each([
    ["Типы встреч", "/owner/event-types"],
    ["Предстоящие встречи", "/owner/bookings"],
  ])("opens «%s» from the header", async (label, href) => {
    const { user } = renderApp("/");

    const nav = screen.getByRole("navigation", { name: "Владельцу" });
    const link = within(nav).getByRole("link", { name: label });
    expect(link.getAttribute("href")).toBe(href);

    await user.click(link);

    expect(screen.getByRole("heading", { level: 1, name: label })).toBeDefined();
  });

  it("opens owner pages from the mobile menu and closes it", async () => {
    const { user } = renderApp("/");

    const burger = screen.getByRole("button", { name: "Открыть меню" });
    expect(burger.getAttribute("aria-expanded")).toBe("false");

    await user.click(burger);

    const menu = await screen.findByRole("dialog", { name: "Меню" });
    await user.click(within(menu).getByRole("link", { name: "Предстоящие встречи" }));

    expect(screen.getByRole("heading", { level: 1, name: "Предстоящие встречи" })).toBeDefined();
    expect(screen.queryByRole("dialog", { name: "Меню" })).toBeNull();
  });

  it("closes the mobile menu with its named close button", async () => {
    const { user } = renderApp("/");

    await user.click(screen.getByRole("button", { name: "Открыть меню" }));
    const menu = await screen.findByRole("dialog", { name: "Меню" });

    await user.click(within(menu).getByRole("button", { name: "Закрыть меню" }));

    expect(screen.queryByRole("dialog", { name: "Меню" })).toBeNull();
    expect(screen.getByRole("button", { name: "Открыть меню" }).getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("returns home from the service name", async () => {
    const { user } = renderApp("/owner/bookings");

    await user.click(screen.getByRole("link", { name: "Календарь звонков" }));

    expect(
      screen.getByRole("heading", { level: 1, name: "Запишитесь на звонок за минуту" }),
    ).toBeDefined();
  });
});

describe("unknown route", () => {
  it("shows not found with a link home", () => {
    renderApp("/missing");

    expect(screen.getByRole("heading", { level: 1, name: "Страница не найдена" })).toBeDefined();
    expect(screen.getByRole("link", { name: "На главную" }).getAttribute("href")).toBe("/");
  });
});
