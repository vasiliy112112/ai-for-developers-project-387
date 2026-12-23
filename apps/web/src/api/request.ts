import type { ApiError, ErrorCode } from "./generated";

const NETWORK_MESSAGE = "Не удалось связаться с сервером. Проверьте подключение и повторите.";
const UNEXPECTED_MESSAGE = "Что-то пошло не так. Повторите попытку.";

/** Failed SDK call with a message that is safe to show in the UI. */
export class ApiRequestError extends Error {
  readonly code: ErrorCode | undefined;
  readonly status: number | undefined;

  constructor(message: string, code?: ErrorCode, status?: number) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.status = status;
  }
}

const isApiError = (value: unknown): value is ApiError =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as ApiError).code === "string" &&
  typeof (value as ApiError).message === "string";

type SdkResult = ({ data: unknown; error: undefined } | { data: undefined; error: unknown }) & {
  response?: Response;
};

type SuccessData<R extends SdkResult> = Extract<R, { error: undefined }>["data"];

/** Awaits a generated SDK call and returns its data or throws ApiRequestError. */
export async function unwrap<R extends SdkResult>(call: Promise<R>): Promise<SuccessData<R>> {
  let result: R;
  try {
    result = await call;
  } catch {
    throw new ApiRequestError(NETWORK_MESSAGE);
  }
  if (result.error === undefined) {
    return result.data as SuccessData<R>;
  }
  const { error, response } = result;
  if (response === undefined) {
    throw new ApiRequestError(NETWORK_MESSAGE);
  }
  if (isApiError(error)) {
    throw new ApiRequestError(error.message, error.code, response.status);
  }
  throw new ApiRequestError(UNEXPECTED_MESSAGE, undefined, response.status);
}
