export const openApiDocument = {
    openapi: "3.0.3",
    info: {
        title: "Notification Preferences Service API",
        version: "1.0.0",
        description:
            "Сервис управления предпочтениями уведомлений: дефолтные настройки, пользовательские override-настройки, quiet hours и глобальные политики.",
    },
    servers: [
        {
            url: "http://localhost:3000",
            description: "Локальный сервер разработки",
        },
    ],
    tags: [
        {name: "Health", description: "Проверка доступности сервиса"},
        {name: "Preferences", description: "Управление предпочтениями пользователя"},
        {name: "Evaluation", description: "Проверка возможности отправки уведомления"},
    ],
    paths: {
        "/health": {
            get: {
                tags: ["Health"],
                summary: "Проверка состояния сервиса",
                responses: {
                    "200": {
                        description: "Сервис доступен",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: {
                                        status: {type: "string", example: "ok"},
                                    },
                                    required: ["status"],
                                },
                            },
                        },
                    },
                },
            },
        },
        "/users/{id}/preferences": {
            get: {
                tags: ["Preferences"],
                summary: "Получить текущие предпочтения пользователя",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        description: "Идентификатор пользователя",
                        schema: {type: "string", example: "user-1"},
                    },
                ],
                responses: {
                    "200": {
                        description: "Эффективные предпочтения пользователя",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/UserPreferencesResponse",
                                },
                            },
                        },
                    },
                },
            },
            post: {
                tags: ["Preferences"],
                summary: "Изменить предпочтения пользователя",
                description:
                    "Поддерживает изменение списка настроек по типу/каналу и настройку quiet hours. Повторная отправка того же состояния идемпотентна.",
                parameters: [
                    {
                        name: "id",
                        in: "path",
                        required: true,
                        description: "Идентификатор пользователя",
                        schema: {type: "string", example: "user-1"},
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/UpdatePreferencesRequest",
                            },
                        },
                    },
                },
                responses: {
                    "200": {
                        description: "Обновленное эффективное состояние предпочтений",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/UserPreferencesResponse",
                                },
                            },
                        },
                    },
                    "400": {
                        description: "Ошибка валидации входных данных",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/ValidationErrorResponse",
                                },
                            },
                        },
                    },
                },
            },
        },
        "/evaluate": {
            post: {
                tags: ["Evaluation"],
                summary: "Проверить возможность отправки уведомления",
                description:
                    "Возвращает решение `allow` или `deny` и краткую причину, учитывая дефолты, override-настройки, quiet hours и глобальные политики.",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/EvaluateRequest",
                            },
                        },
                    },
                },
                responses: {
                    "200": {
                        description: "Результат оценки возможности отправки",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/EvaluateResponse",
                                },
                            },
                        },
                    },
                    "400": {
                        description: "Ошибка валидации входных данных",
                        content: {
                            "application/json": {
                                schema: {
                                    $ref: "#/components/schemas/ValidationErrorResponse",
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    components: {
        schemas: {
            Channel: {
                type: "string",
                description: "Канал доставки уведомления",
                enum: ["email", "sms", "push"],
            },
            Region: {
                type: "string",
                description: "Регион, в котором применяется глобальная политика",
                enum: ["EU", "US", "RU", "APAC", "GLOBAL"],
            },
            NotificationType: {
                type: "string",
                description: "Тип уведомления",
                enum: [
                    "transactional_email",
                    "marketing_email",
                    "marketing_sms",
                    "marketing_push",
                    "transactional_push",
                ],
            },
            PreferenceState: {
                type: "object",
                description: "Состояние предпочтения для конкретного типа уведомления и канала",
                properties: {
                    notificationType: {
                        $ref: "#/components/schemas/NotificationType",
                    },
                    channel: {
                        $ref: "#/components/schemas/Channel",
                    },
                    enabled: {
                        type: "boolean",
                        description: "Разрешена ли отправка данного типа уведомления по каналу",
                        example: false,
                    },
                },
                required: ["notificationType", "channel", "enabled"],
            },
            QuietHours: {
                type: "object",
                description:
                    "Период локального времени пользователя, в течение которого уведомления могут быть ограничены",
                properties: {
                    enabled: {
                        type: "boolean",
                        description: "Включены ли quiet hours",
                        example: true,
                    },
                    start: {
                        type: "string",
                        description: "Время начала в формате HH:mm",
                        example: "22:00",
                    },
                    end: {
                        type: "string",
                        description: "Время окончания в формате HH:mm",
                        example: "08:00",
                    },
                    timezone: {
                        type: "string",
                        description: "IANA-таймзона пользователя",
                        example: "Europe/Berlin",
                    },
                    appliesTo: {
                        type: "string",
                        description:
                            "Область действия quiet hours: только нетранзакционные уведомления или все уведомления",
                        enum: ["non_transactional", "all"],
                    },
                },
                required: ["enabled", "start", "end", "timezone", "appliesTo"],
            },
            UserPreferencesResponse: {
                type: "object",
                properties: {
                    userId: {
                        type: "string",
                        description: "Идентификатор пользователя",
                        example: "user-1",
                    },
                    preferences: {
                        type: "array",
                        items: {
                            $ref: "#/components/schemas/PreferenceState",
                        },
                    },
                    quietHours: {
                        oneOf: [
                            {$ref: "#/components/schemas/QuietHours"},
                            {type: "null"},
                        ],
                    },
                },
                required: ["userId", "preferences", "quietHours"],
            },
            UpdatePreferencesRequest: {
                type: "object",
                description:
                    "Команда обновления предпочтений пользователя. Должна содержать хотя бы одно изменение.",
                properties: {
                    preferences: {
                        type: "array",
                        description: "Список изменений разрешений по типу уведомления и каналу",
                        minItems: 1,
                        items: {
                            $ref: "#/components/schemas/PreferenceState",
                        },
                    },
                    quietHours: {
                        $ref: "#/components/schemas/QuietHours",
                    },
                },
            },
            EvaluateRequest: {
                type: "object",
                properties: {
                    userId: {
                        type: "string",
                        description: "Идентификатор пользователя",
                        example: "user-1",
                    },
                    notificationType: {
                        $ref: "#/components/schemas/NotificationType",
                    },
                    channel: {
                        $ref: "#/components/schemas/Channel",
                    },
                    region: {
                        $ref: "#/components/schemas/Region",
                    },
                    datetime: {
                        type: "string",
                        format: "date-time",
                        description: "Момент времени, для которого выполняется проверка",
                        example: "2026-05-21T21:30:00Z",
                    },
                },
                required: ["userId", "notificationType", "channel", "region", "datetime"],
            },
            EvaluateResponse: {
                type: "object",
                properties: {
                    decision: {
                        type: "string",
                        description: "Решение по отправке уведомления",
                        enum: ["allow", "deny"],
                    },
                    reason: {
                        type: "string",
                        description: "Причина принятого решения",
                        enum: [
                            "allowed",
                            "blocked_by_global_policy",
                            "disabled_by_user_preference",
                            "blocked_by_quiet_hours",
                            "disabled_by_default_preference",
                            "invalid_channel_for_notification_type",
                            "invalid_datetime",
                        ],
                    },
                },
                required: ["decision", "reason"],
            },
            ValidationIssue: {
                type: "object",
                properties: {
                    code: {type: "string", example: "invalid_value"},
                    path: {
                        type: "array",
                        items: {
                            oneOf: [{type: "string"}, {type: "number"}],
                        },
                    },
                    message: {
                        type: "string",
                        example: "Invalid IANA timezone",
                    },
                },
                required: ["code", "path", "message"],
            },
            ValidationErrorResponse: {
                type: "object",
                properties: {
                    error: {
                        type: "string",
                        example: "validation_error",
                    },
                    details: {
                        type: "array",
                        items: {
                            $ref: "#/components/schemas/ValidationIssue",
                        },
                    },
                },
                required: ["error", "details"],
            },
        },
    },
} as const;
