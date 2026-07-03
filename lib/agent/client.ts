import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/** Default model for Kyro. Override with AGENT_MODEL env if ever needed. */
export const AGENT_MODEL = process.env.AGENT_MODEL || "claude-opus-4-8";

/** Hard ceiling on model output per loop iteration (thinking + text). */
export const AGENT_MAX_TOKENS = 8192;

/** Max tool-use round-trips per user turn before Kyro is asked to wrap up. */
export const AGENT_MAX_ITERATIONS = 12;

let client: Anthropic | null = null;

/** Lazy singleton — reads ANTHROPIC_API_KEY from the server env. */
export function anthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Kyro isn't configured (ANTHROPIC_API_KEY missing)");
  }
  if (!client) client = new Anthropic();
  return client;
}
