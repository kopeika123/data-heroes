import {DateTime, IANAZone} from "luxon";
import {z} from "zod";
import {
    CHANNELS,
    NOTIFICATION_TYPES,
    REGIONS,
    isChannelValidForType,
} from "../domain/notification.js";

const preferenceSchema = z.object({
    notificationType: z.enum(NOTIFICATION_TYPES),
    channel: z.enum(CHANNELS),
    enabled: z.boolean(),
}).refine(
    (value) => isChannelValidForType(value.notificationType, value.channel),
    {
        message: "Channel does not match notification type",
        path: ["channel"],
    },
);

export const updatePreferencesSchema = z.object({
    preferences: z.array(preferenceSchema).min(1).optional(),
    quietHours: z
        .object({
            enabled: z.boolean(),
            start: z.string().regex(/^\d{2}:\d{2}$/),
            end: z.string().regex(/^\d{2}:\d{2}$/),
            timezone: z.string().refine((value) => IANAZone.isValidZone(value), {
                message: "Invalid IANA timezone",
            }),
            appliesTo: z.enum(["non_transactional", "all"]),
        })
        .optional(),
})
    .refine((value) => value.preferences || value.quietHours, {
        message: "At least one update must be provided",
    });

export const evaluateSchema = z.object({
    userId: z.string().min(1),
    notificationType: z.enum(NOTIFICATION_TYPES),
    channel: z.enum(CHANNELS),
    region: z.enum(REGIONS),
    datetime: z.string().refine((value) => DateTime.fromISO(value).isValid, {
        message: "Invalid ISO datetime",
    }),
}).refine(
    (value) => isChannelValidForType(value.notificationType, value.channel),
    {
        message: "Channel does not match notification type",
        path: ["channel"],
    },
);
