import type { z } from "zod";
import { ApiHttpError } from "./errors.js";

function describeIssue(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === undefined ? "обязательное поле" : "неверный тип значения";
    case "too_small":
      if (issue.origin === "string" && Number(issue.minimum) === 1) {
        return "обязательное поле";
      }
      return issue.origin === "string"
        ? `не короче ${String(issue.minimum)} символов`
        : `не меньше ${String(issue.minimum)}`;
    case "too_big":
      return issue.origin === "string"
        ? `не длиннее ${String(issue.maximum)} символов`
        : `не больше ${String(issue.maximum)}`;
    case "invalid_format":
      return "неверный формат";
    default:
      return "некорректное значение";
  }
}

/** Copy of a JSON object with the listed string fields trimmed; anything else is returned as is. */
function trimFields(input: unknown, fields: readonly string[]): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }
  const copy: Record<string, unknown> = { ...input };
  for (const field of fields) {
    const value = copy[field];
    if (typeof value === "string") {
      copy[field] = value.trim();
    }
  }
  return copy;
}

/**
 * Validates input with a schema generated from the contract and turns the first
 * problem into a VALIDATION_ERROR with a message that names the field.
 * Fields listed in `trim` are trimmed first, so length limits apply after trimming (specification).
 */
export function parseInput<T>(
  schema: z.ZodType<T>,
  input: unknown,
  labels: Record<string, string>,
  trim: readonly string[] = [],
): T {
  const result = schema.safeParse(trimFields(input, trim));
  if (result.success) {
    return result.data;
  }
  const issue = result.error.issues[0];
  if (issue === undefined) {
    throw new ApiHttpError("VALIDATION_ERROR", "Некорректные данные.");
  }
  const field = issue.path[0];
  if (field === undefined) {
    throw new ApiHttpError("VALIDATION_ERROR", "Тело запроса должно быть JSON-объектом.");
  }
  const label = labels[String(field)] ?? String(field);
  throw new ApiHttpError("VALIDATION_ERROR", `Поле «${label}»: ${describeIssue(issue)}.`);
}
