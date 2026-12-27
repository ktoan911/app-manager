import { z } from "zod";
import { readImage, runAssistant } from "@/lib/assistant";
import { handle } from "@/lib/http";

export const maxDuration = 120;

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(6_000) }))
    .min(1)
    .max(30)
    .refine((m) => m.at(-1)?.role === "user" && m.at(-1)?.content.trim() !== ""),
  image: z
    .string()
    .max(4_000_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
    .optional(),
});

export const POST = (request: Request) =>
  handle(request, body, ({ messages, image }) =>
    image ? readImage(image, messages.at(-1)!.content.slice(0, 2_000)) : runAssistant(messages),
  );
