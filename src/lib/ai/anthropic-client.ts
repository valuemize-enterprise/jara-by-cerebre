import Anthropic from "@anthropic-ai/sdk";

export class AIStudioNotConfiguredError extends Error {
  constructor() {
    super(
      "The AI Template Studio isn't configured yet — ANTHROPIC_API_KEY is missing. Add it to your environment to enable AI generation."
    );
    this.name = "AIStudioNotConfiguredError";
  }
}

/** Configurable so a different model can be swapped in without a
 * code change — see .env.example. Defaults to a fast, capable model
 * well-suited to structured, tool-constrained generation. */
const DEFAULT_MODEL = "claude-sonnet-5";

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
}

let cachedClient: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (cachedClient) return cachedClient;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new AIStudioNotConfiguredError();
  }

  cachedClient = new Anthropic({ apiKey });
  return cachedClient;
}
