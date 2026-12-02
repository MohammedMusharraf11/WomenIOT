import { z } from "zod";

export const alertIdSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{8,64}$/,
    "alertId must be 8-64 characters of A-Z, a-z, 0-9, _ or -"
  );

const locationWithFixSchema = z.object({
  alertId: alertIdSchema,
  fix: z.literal(true),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  satellites: z.number().int().min(0).max(50).optional(),
  fixAgeSec: z.number().finite().min(0).optional(),
});

const locationWithoutFixSchema = z.object({
  alertId: alertIdSchema,
  fix: z.literal(false),
});

export const locationPayloadSchema = z.discriminatedUnion("fix", [
  locationWithFixSchema,
  locationWithoutFixSchema,
]);

export type LocationPayload = z.infer<typeof locationPayloadSchema>;
