import type { ApiError, ErrorCode } from "./generated/index.js";

const statusByCode: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  SLOT_CONFLICT: 409,
  EVENT_TYPE_EXISTS: 409,
  INTERNAL_ERROR: 500,
};

/** Error that is sent to the client as the unified {code, message} body. */
export class ApiHttpError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "ApiHttpError";
    this.code = code;
    this.statusCode = statusByCode[code];
  }

  toBody(): ApiError {
    return { code: this.code, message: this.message };
  }
}
