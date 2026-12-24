import "@typespec/http";
import "@typespec/openapi";
import "@typespec/openapi3";

using Http;
using OpenAPI;

/** API календаря звонков. Источник контракта: этот файл; OpenAPI и SDK генерируются командой `npm run generate`. */
@service(#{ title: "Call Calendar API" })
@info(#{ version: "0.1.0" })
@server("/", "Same origin")
namespace CallCalendar;

/** Стабильные коды ошибок. */
enum ErrorCode {
  VALIDATION_ERROR,
  NOT_FOUND,
  SLOT_CONFLICT,
  EVENT_TYPE_EXISTS,
  INTERNAL_ERROR,
}

/** Единый формат ошибки API. */
model ApiError {
  code: ErrorCode;

  /** Сообщение, пригодное для показа пользователю. */
  message: string;
}

/** Тип встречи, который предлагает владелец календаря. */
model EventType {
  /** Уникальный slug, задаётся владельцем. */
  @pattern("^[a-z0-9]+(?:-[a-z0-9]+)*$")
  @minLength(1)
  @maxLength(64)
  id: string;

  @minLength(1)
  @maxLength(120)
  title: string;

  @maxLength(2000)
  description: string;

  /** Длительность в минутах. */
  @minValue(15)
  @maxValue(480)
  durationMinutes: int32;
}

@error
model ValidationErrorResponse {
  @statusCode _: 400;
  ...ApiError;
}

@error
model NotFoundErrorResponse {
  @statusCode _: 404;
  ...ApiError;
}

@error
model ConflictErrorResponse {
  @statusCode _: 409;
  ...ApiError;
}

/** Непредвиденная ошибка сервера: INTERNAL_ERROR без подробностей и stack trace. */
@error
model InternalErrorResponse {
  @statusCode _: 500;
  ...ApiError;
}

model EventTypeList {
  items: EventType[];
}

/** Свободный интервал для записи, полуоткрытый [startAt, endAt). */
model Slot {
  startAt: offsetDateTime;
  endAt: offsetDateTime;
}

/** Свободные старты выбранного типа в один календарный день владельца. */
model DaySlots {
  date: plainDate;

  /** Часовой пояс владельца, в котором показывается время, например Europe/Moscow. */
  timeZone: string;

  slots: Slot[];
}

/** Окно записи: 14 календарных дней с завтрашнего дня в поясе владельца. */
model BookingWindow {
  timeZone: string;
  firstDate: plainDate;
  lastDate: plainDate;
}

/** Данные гостя для записи на выбранный старт. Конец встречи вычисляет сервер. */
model CreateBookingRequest {
  @minLength(1)
  eventTypeId: string;

  /** Начало встречи: один из свободных стартов, RFC 3339 со смещением. */
  startAt: offsetDateTime;

  @minLength(1)
  @maxLength(120)
  guestName: string;

  @format("email")
  @maxLength(254)
  guestEmail: string;

  /** Тема разговора, одна строка. Пробелы и переводы строк по краям обрезаются; перевод строки внутри отклоняется. Пустая строка означает, что темы нет. */
  @maxLength(120)
  topic?: string;
}

/** Бронирование слота гостем. */
model Booking {
  id: string;
  eventTypeId: string;

  /** Название типа встречи (типы неизменяемы, решение 05). */
  eventTypeTitle: string;

  guestName: string;
  guestEmail: string;

  /** Тема разговора; поля нет, если гость её не указал. */
  @maxLength(120)
  topic?: string;

  startAt: offsetDateTime;
  endAt: offsetDateTime;
}

model BookingList {
  items: Booking[];
}

model HealthStatus {
  status: "ok";
}

@route("/api/health")
@tag("health")
interface Health {
  @get
  @operationId("getHealth")
  get(): HealthStatus | InternalErrorResponse;
}

@route("/api/booking-window")
@tag("schedule")
interface Schedule {
  /** Даты, доступные для записи сейчас. */
  @get
  @operationId("getBookingWindow")
  get(): BookingWindow | InternalErrorResponse;
}

@route("/api/event-types")
@tag("eventTypes")
interface EventTypes {
  /** Каталог типов встреч для гостя. */
  @get
  @operationId("listEventTypes")
  list(): EventTypeList | InternalErrorResponse;

  /** Владелец создаёт тип встречи. Занятый id — 409 EVENT_TYPE_EXISTS. */
  @post
  @operationId("createEventType")
  create(@body body: EventType): {
    @statusCode _: 201;
    @body body: EventType;
  } | ValidationErrorResponse | ConflictErrorResponse | InternalErrorResponse;

  /** Свободные старты типа на дату. Дата вне окна или неверная — 400, неизвестный тип — 404. */
  @get
  @route("{id}/slots")
  @operationId("listSlots")
  slots(@path id: string, @query date: plainDate): DaySlots | ValidationErrorResponse | NotFoundErrorResponse | InternalErrorResponse;
}

@route("/api/bookings")
@tag("bookings")
interface Bookings {
  /** Предстоящие встречи владельца: все типы, по возрастанию начала, без уже начавшихся. */
  @get
  @operationId("listBookings")
  list(): BookingList | InternalErrorResponse;

  /**
   * Гость бронирует слот. Сервер проверяет окно, сетку, рабочие часы и пересечение
   * с бронированиями любых типов атомарно: занятый слот — 409 SLOT_CONFLICT.
   */
  @post
  @operationId("createBooking")
  create(@body body: CreateBookingRequest): {
    @statusCode _: 201;
    @body body: Booking;
  } | ValidationErrorResponse | NotFoundErrorResponse | ConflictErrorResponse | InternalErrorResponse;
}
