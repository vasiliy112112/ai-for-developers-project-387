import { Button, Card, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { Link } from "react-router";

const benefits = [
  {
    title: "Без регистрации",
    text: "Достаточно имени и email — аккаунт не нужен.",
  },
  {
    title: "Только свободное время",
    text: "Показываем доступные слоты на 14 дней вперёд.",
  },
  {
    title: "Без накладок",
    text: "Одно время нельзя занять дважды, даже встречами разных типов.",
  },
] as const;

export function HomePage() {
  return (
    <Stack gap="xl">
      <Stack gap="md" maw={640}>
        <Title order={1}>Запишитесь на звонок за минуту</Title>
        <Text size="lg">
          Выберите тип встречи, удобный день и свободное время — владелец календаря увидит
          бронирование в списке предстоящих встреч.
        </Text>
        <div>
          <Button component={Link} to="/book" size="lg">
            Записаться на звонок
          </Button>
        </div>
      </Stack>

      <section aria-labelledby="benefits-title">
        <Title order={2} id="benefits-title" mb="md">
          Почему это удобно
        </Title>
        <SimpleGrid
          cols={{ base: 1, sm: 3 }}
          spacing="lg"
          component="ul"
          style={{ listStyle: "none", padding: 0, margin: 0 }}
        >
          {benefits.map((benefit) => (
            <Card key={benefit.title} component="li" withBorder padding="lg">
              <Title order={3} size="h4" mb="xs">
                {benefit.title}
              </Title>
              <Text c="gray.7">{benefit.text}</Text>
            </Card>
          ))}
        </SimpleGrid>
      </section>
    </Stack>
  );
}
