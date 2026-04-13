import { z } from 'zod';

export const RouteConfigSchema = z.object({
  path: z.string(),
  method: z.string().optional(),
  delay: z.union([z.number().int().nonnegative(), z.string()]).optional(),
  failure: z
    .object({
      rate: z.number().min(0).max(1).optional(),
      codes: z.array(z.number().int().positive()).optional(),
    })
    .optional(),
});

export const ChaosConfigSchema = z.object({
  server: z.object({
    port: z.number().int().positive().default(3000),
    target: z
      .string()
      .url({
        message: 'Target must be a valid URL (e.g., http://localhost:8080)',
      }),
  }),
  global: z
    .object({
      delay: z.union([z.number().int().nonnegative(), z.string()]).optional(),
      failure: z
        .object({
          rate: z.number().min(0).max(1).default(0),
          codes: z.array(z.number().int().positive()).default([500]),
        })
        .default({
          rate: 0,
          codes: [500],
        }),
    })
    .default({
      delay: undefined,
      failure: {
        rate: 0,
        codes: [500],
      },
    }),
  routes: z.array(RouteConfigSchema).optional(),
});

export type RouteConfig = z.infer<typeof RouteConfigSchema>;
export type ChaosConfig = z.infer<typeof ChaosConfigSchema>;
