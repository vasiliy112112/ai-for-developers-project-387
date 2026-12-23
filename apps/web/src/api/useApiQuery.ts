import { useCallback, useEffect, useState } from "react";
import { ApiRequestError } from "./request";

type Settled<T> = { status: "error"; message: string } | { status: "success"; data: T };

export type QueryState<T> = { status: "loading" } | Settled<T>;

interface Request<T> {
  load: () => Promise<T>;
}

const FALLBACK_MESSAGE = "Что-то пошло не так. Повторите попытку.";

/**
 * Loads data through the generated SDK and exposes loading/error/success states
 * with a retry. A new `load` function (e.g. for another date) starts a new request;
 * keep it stable with useCallback otherwise.
 */
export function useApiQuery<T>(load: () => Promise<T>): QueryState<T> & { retry: () => void } {
  const [request, setRequest] = useState<Request<T>>(() => ({ load }));
  const [result, setResult] = useState<{ request: Request<T>; state: Settled<T> } | null>(null);

  if (request.load !== load) {
    setRequest({ load });
  }

  useEffect(() => {
    let active = true;
    request.load().then(
      (data) => {
        if (active) setResult({ request, state: { status: "success", data } });
      },
      (error: unknown) => {
        if (active) {
          const message = error instanceof ApiRequestError ? error.message : FALLBACK_MESSAGE;
          setResult({ request, state: { status: "error", message } });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [request]);

  const retry = useCallback(() => setRequest({ load }), [load]);
  const state: QueryState<T> =
    result !== null && result.request === request ? result.state : { status: "loading" };

  return { ...state, retry };
}
