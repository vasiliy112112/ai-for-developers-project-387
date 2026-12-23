import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";

const documentUrl = new URL(
  "../../../../packages/contract/generated/openapi.json",
  import.meta.url,
);
const document = JSON.parse(readFileSync(documentUrl, "utf8")) as {
  paths: Record<string, Record<string, { responses: Record<string, unknown> }>>;
};

const addFormats = addFormatsModule as unknown as typeof addFormatsModule.default;
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(document, "openapi");

const escapePointer = (segment: string): string =>
  segment.replaceAll("~", "~0").replaceAll("/", "~1");

/**
 * Asserts that a real HTTP response matches the generated OpenAPI document:
 * the status is declared for the operation and the JSON body matches its schema.
 */
export async function expectMatchesContract(
  response: Response,
  method: "get" | "post",
  pathTemplate: string,
): Promise<unknown> {
  const operation = document.paths[pathTemplate]?.[method];
  if (operation === undefined) {
    throw new Error(`Operation ${method.toUpperCase()} ${pathTemplate} is not in the contract`);
  }
  const status = String(response.status);
  if (!(status in operation.responses)) {
    throw new Error(`Status ${status} is not declared for ${method.toUpperCase()} ${pathTemplate}`);
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      `Expected JSON, got ${response.headers.get("content-type") ?? "no content-type"}`,
    );
  }
  const body: unknown = await response.json();
  const pointer = [
    "paths",
    escapePointer(pathTemplate),
    method,
    "responses",
    status,
    "content",
    escapePointer("application/json"),
    "schema",
  ].join("/");
  const validate = ajv.getSchema(`openapi#/${pointer}`);
  if (validate === undefined) {
    throw new Error(`No JSON schema at ${pointer}`);
  }
  if (!validate(body)) {
    throw new Error(
      `Response does not match contract: ${ajv.errorsText(validate.errors)}\n${JSON.stringify(body)}`,
    );
  }
  return body;
}
