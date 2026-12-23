import { Alert, Button, Center, Loader, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";
import type { QueryState } from "../api/useApiQuery";

interface QueryStatusProps<T> {
  query: QueryState<T> & { retry: () => void };
  loadingLabel: string;
  children: (data: T) => ReactNode;
}

/** Shared loading and error states with a retry button. */
export function QueryStatus<T>({ query, loadingLabel, children }: QueryStatusProps<T>) {
  if (query.status === "loading") {
    return (
      <Center component="output" py="xl" aria-live="polite">
        <Loader size="md" aria-hidden />
        <Text ml="sm">{loadingLabel}</Text>
      </Center>
    );
  }
  if (query.status === "error") {
    return (
      <Alert color="red" title="Не удалось загрузить данные" role="alert">
        <Stack gap="sm" align="flex-start">
          <Text>{query.message}</Text>
          <Button variant="light" color="red" onClick={query.retry}>
            Повторить
          </Button>
        </Stack>
      </Alert>
    );
  }
  return <>{children(query.data)}</>;
}
