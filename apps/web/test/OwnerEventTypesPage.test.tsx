import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createStore } from "../../api/src/store";
import { useRealApi } from "./apiServer";
import { renderApp } from "./renderApp";

function describedBy(input: HTMLElement): string {
  const ids = input.getAttribute("aria-describedby") ?? "";
  return ids
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

describe("Owner creates an event type (UI → SDK → real API)", () => {
  it("creates a type, confirms it and shows it in the guest catalog", async () => {
    await useRealApi();
    const { user } = renderApp("/owner/event-types");
    await screen.findByText("Пока нет ни одного типа встречи.");

    await user.type(screen.getByRole("textbox", { name: /Идентификатор/ }), "intro-call");
    await user.type(screen.getByRole("textbox", { name: /Название/ }), "Знакомство");
    await user.type(screen.getByRole("textbox", { name: /Описание/ }), "Короткий звонок");
    const duration = screen.getByRole("textbox", { name: /Длительность/ });
    await user.clear(duration);
    await user.type(duration, "45");
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain("«Знакомство» уже виден гостям");
    const created = await screen.findByRole("list", { name: "Созданные типы" });
    expect(created.textContent).toContain("Знакомство");
    expect(created.textContent).toContain("45 мин");
    expect((screen.getByRole("textbox", { name: /Идентификатор/ }) as HTMLInputElement).value).toBe(
      "",
    );
  });

  it("shows field errors linked to inputs and does not call the API", async () => {
    const store = createStore();
    await useRealApi({ store });
    const { user } = renderApp("/owner/event-types");

    const id = screen.getByRole("textbox", { name: /Идентификатор/ });
    await user.type(id, "Bad Id");
    const duration = screen.getByRole("textbox", { name: /Длительность/ });
    await user.clear(duration);
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(id.getAttribute("aria-invalid")).toBe("true");
    expect(describedBy(id)).toContain("Только строчные латинские буквы");
    const title = screen.getByRole("textbox", { name: /Название/ });
    expect(title.getAttribute("aria-invalid")).toBe("true");
    expect(describedBy(title)).toContain("Укажите название.");
    expect(describedBy(duration)).toContain("от 15 до 480");
    expect(store.listEventTypes()).toEqual([]);
  });

  it("shows the server conflict for a taken id on the id field", async () => {
    const store = createStore();
    store.addEventType({
      id: "intro",
      title: "Существующий",
      description: "",
      durationMinutes: 30,
    });
    await useRealApi({ store });
    const { user } = renderApp("/owner/event-types");

    const id = screen.getByRole("textbox", { name: /Идентификатор/ });
    await user.type(id, "intro");
    await user.type(screen.getByRole("textbox", { name: /Название/ }), "Новый");
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    await screen.findByText(/уже существует/);
    expect(id.getAttribute("aria-invalid")).toBe("true");
    expect(describedBy(id)).toContain("«intro» уже существует");
    expect(store.listEventTypes()).toHaveLength(1);
  });

  it("makes a created type visible in the guest catalog without restart", async () => {
    await useRealApi();
    const { user } = renderApp("/owner/event-types");

    await user.type(screen.getByRole("textbox", { name: /Идентификатор/ }), "consult");
    await user.type(screen.getByRole("textbox", { name: /Название/ }), "Консультация");
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));
    await screen.findByText(/уже виден гостям/);

    await user.click(screen.getByRole("link", { name: "Календарь звонков" }));
    await user.click(await screen.findByRole("link", { name: "Записаться на звонок" }));

    const catalog = await screen.findByRole("list", { name: "Типы встреч" });
    expect(within(catalog).getByRole("heading", { name: "Консультация" })).toBeDefined();
  });
});
