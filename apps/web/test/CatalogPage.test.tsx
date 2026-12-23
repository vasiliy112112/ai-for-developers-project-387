import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createStore } from "../../api/src/store";
import { useRealApi, useUnreachableApi } from "./apiServer";
import { renderApp } from "./renderApp";

describe("Catalog page (UI → generated SDK → real API)", () => {
  it("shows loading, then each event type with title, description and duration", async () => {
    const store = createStore();
    store.addEventType({
      id: "intro",
      title: "Знакомство",
      description: "Короткий звонок",
      durationMinutes: 30,
    });
    store.addEventType({
      id: "deep-dive",
      title: "Разбор проекта",
      description: "",
      durationMinutes: 90,
    });
    await useRealApi({ store });

    renderApp("/book");

    expect(screen.getByRole("status").textContent).toContain("Загружаем типы встреч");
    const list = await screen.findByRole("list", { name: "Типы встреч" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole("heading", { name: "Знакомство" })).toBeDefined();
    expect(items[0]?.textContent).toContain("Короткий звонок");
    expect(items[0]?.textContent).toContain("30 мин");
    expect(within(items[1]!).getByRole("heading", { name: "Разбор проекта" })).toBeDefined();
    expect(items[1]?.textContent).toContain("1 ч 30 мин");
  });

  it("explains an empty catalog", async () => {
    await useRealApi();

    renderApp("/book");

    expect(await screen.findByText(/ещё не создал ни одного типа встречи/)).toBeDefined();
    expect(screen.queryByRole("list", { name: "Типы встреч" })).toBeNull();
  });

  it("shows an error with a retry that recovers once the API is reachable", async () => {
    useUnreachableApi();
    const { user } = renderApp("/book");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Не удалось связаться с сервером");

    const store = createStore();
    store.addEventType({ id: "intro", title: "Знакомство", description: "", durationMinutes: 30 });
    await useRealApi({ store });
    await user.click(within(alert).getByRole("button", { name: "Повторить" }));

    expect(await screen.findByRole("heading", { name: "Знакомство" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
