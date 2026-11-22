// The report registry's gate: the model's structured report validates against a fixed component set before anything
// renders, and anything invalid, unregistered or oversized falls back to the answer's own text, which is always there.
// The pattern is OpenUI's (a registered component set, schema-checked before render); the set and the gate are EA
// Browser's own, and Markdown remains the fallback that can never break the panel.
import { z } from 'zod';

export const FactListSchema = z.object({
  type: z.literal('fact-list'),
  title: z.string().max(120).optional(),
  facts: z
    .array(z.object({ label: z.string().min(1).max(120), value: z.string().min(1).max(300) }))
    .min(1)
    .max(12),
});

export const TableSchema = z
  .object({
    type: z.literal('table'),
    title: z.string().max(120).optional(),
    columns: z.array(z.string().min(1).max(60)).min(2).max(8),
    rows: z
      .array(z.array(z.string().max(200)).max(8))
      .min(1)
      .max(50),
  })
  .refine(t => t.rows.every(r => r.length === t.columns.length), {
    message: 'every row must have one cell per column',
  });

export const SummarySchema = z.object({
  type: z.literal('summary'),
  text: z.string().min(1).max(2_000),
});

export const ChoicesSchema = z.object({
  type: z.literal('choices'),
  question: z.string().min(1).max(200),
  options: z
    .array(z.object({ label: z.string().min(1).max(80), send: z.string().min(1).max(300) }))
    .min(2)
    .max(4),
});

export const ReportComponentSchema = z.discriminatedUnion('type', [
  FactListSchema,
  TableSchema,
  SummarySchema,
  ChoicesSchema,
]);
export type ReportComponent = z.infer<typeof ReportComponentSchema>;

export const ReportPayloadSchema = z.object({
  title: z.string().max(120).optional(),
  components: z.array(ReportComponentSchema).min(1).max(6),
});
export type ReportPayload = z.infer<typeof ReportPayloadSchema>;

/** The gate: parse and validate, or lose the payload entirely (the answer text remains). */
export function gateReport(payload: unknown): ReportPayload | undefined {
  const parsed = ReportPayloadSchema.safeParse(payload);
  return parsed.success ? parsed.data : undefined;
}
