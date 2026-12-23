import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Group,
  NumberInput,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import { useState, type FormEvent } from "react";
import { createEventType, listEventTypes } from "../api/generated";
import { ApiRequestError, unwrap } from "../api/request";
import { useApiQuery } from "../api/useApiQuery";
import { QueryStatus } from "../components/QueryStatus";
import { formatDuration } from "../format";

interface FormValues {
  id: string;
  title: string;
  description: string;
  durationMinutes: number | string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

const emptyForm: FormValues = { id: "", title: "", description: "", durationMinutes: 30 };
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (values.id === "") errors.id = "Укажите идентификатор.";
  else if (values.id.length > 64) errors.id = "Не длиннее 64 символов.";
  else if (!ID_PATTERN.test(values.id))
    errors.id = "Только строчные латинские буквы, цифры и дефис между ними.";
  const title = values.title.trim();
  if (title === "") errors.title = "Укажите название.";
  else if (title.length > 120) errors.title = "Не длиннее 120 символов.";
  if (values.description.length > 2000) errors.description = "Не длиннее 2000 символов.";
  const duration = values.durationMinutes;
  if (
    typeof duration !== "number" ||
    !Number.isInteger(duration) ||
    duration < 15 ||
    duration > 480
  )
    errors.durationMinutes = "Целое число минут от 15 до 480.";
  return errors;
}

const loadEventTypes = () => unwrap(listEventTypes()).then((list) => list.items);

export function OwnerEventTypesPage() {
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [load, setLoad] = useState(() => loadEventTypes);
  const eventTypes = useApiQuery(load);

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreated(null);
    setFormError(null);
    const fieldErrors = validate(values);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      const eventType = await unwrap(
        createEventType({
          body: {
            id: values.id,
            title: values.title.trim(),
            description: values.description.trim(),
            durationMinutes: values.durationMinutes as number,
          },
        }),
      );
      setCreated(eventType.title);
      setValues(emptyForm);
      setLoad(() => () => loadEventTypes());
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "EVENT_TYPE_EXISTS") {
        setErrors({ id: error.message });
      } else {
        setFormError(error instanceof ApiRequestError ? error.message : "Не удалось создать тип.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack gap="xl">
      <Title order={1}>Типы встреч</Title>

      <Card withBorder padding="lg" component="section" aria-labelledby="new-event-type-title">
        <Title order={2} size="h3" id="new-event-type-title" mb="md">
          Новый тип встречи
        </Title>
        <form onSubmit={submit} noValidate>
          <Stack gap="md">
            <Box component="output" display="block">
              {created !== null && (
                <Alert color="green" title="Тип встречи создан">
                  «{created}» уже виден гостям в каталоге.
                </Alert>
              )}
            </Box>
            {formError !== null && (
              <Alert color="red" title="Не удалось создать тип" role="alert">
                {formError}
              </Alert>
            )}
            <TextInput
              label="Идентификатор"
              description="Латинские строчные буквы, цифры и дефис, например intro-call"
              required
              value={values.id}
              onChange={(event) => update("id", event.currentTarget.value)}
              error={errors.id}
              autoComplete="off"
            />
            <TextInput
              label="Название"
              required
              value={values.title}
              onChange={(event) => update("title", event.currentTarget.value)}
              error={errors.title}
            />
            <Textarea
              label="Описание"
              autosize
              minRows={2}
              value={values.description}
              onChange={(event) => update("description", event.currentTarget.value)}
              error={errors.description}
            />
            <NumberInput
              label="Длительность, минут"
              required
              min={15}
              max={480}
              step={15}
              allowDecimal={false}
              value={values.durationMinutes}
              onChange={(value) => update("durationMinutes", value)}
              error={errors.durationMinutes}
            />
            <Group>
              <Button type="submit" loading={submitting}>
                Создать тип встречи
              </Button>
            </Group>
          </Stack>
        </form>
      </Card>

      <Stack gap="md" component="section" aria-labelledby="existing-event-types-title">
        <Title order={2} size="h3" id="existing-event-types-title">
          Созданные типы
        </Title>
        <QueryStatus query={eventTypes} loadingLabel="Загружаем типы встреч…">
          {(items) =>
            items.length === 0 ? (
              <Text c="gray.7">Пока нет ни одного типа встречи.</Text>
            ) : (
              <Stack
                component="ul"
                aria-label="Созданные типы"
                gap="xs"
                style={{ listStyle: "none", padding: 0, margin: 0 }}
              >
                {items.map((item) => (
                  <Group component="li" key={item.id} justify="space-between" wrap="nowrap">
                    <Text>
                      {item.title}{" "}
                      <Text span c="gray.7">
                        ({item.id})
                      </Text>
                    </Text>
                    <Badge variant="light">{formatDuration(item.durationMinutes)}</Badge>
                  </Group>
                ))}
              </Stack>
            )
          }
        </QueryStatus>
      </Stack>
    </Stack>
  );
}
