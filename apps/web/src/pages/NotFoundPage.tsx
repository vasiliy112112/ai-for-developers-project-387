import { Anchor, Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <Stack gap="md">
      <Title order={1}>Страница не найдена</Title>
      <Text>Такого адреса нет.</Text>
      <Anchor component={Link} to="/">
        На главную
      </Anchor>
    </Stack>
  );
}
