/*
 * What the models cost, in US dollars per million tokens, to estimate a bill from the tokens a task used. Claude's
 * list prices, read from https://platform.claude.com/docs/en/about-claude/pricing on 30 Dec 2026. A model that is not
 * here has no estimate: the page says so instead of guessing. Update the table when a price or the model changes.
 */

export type AiTokens = { input: number; cacheRead: number; cacheWrite: number; output: number };
type Price = AiTokens;

const price = (input: number, cacheWrite: number, cacheRead: number, output: number): Price => ({ input, cacheRead, cacheWrite, output });

const PRICES: Record<string, Price> = {
  "claude-fable-5-2": price(8, 10, 0.2, 40),
  "claude-fable-5-1": price(10, 12.5, 0.25, 50),
  "claude-fable-5": price(10, 12.5, 1, 50),
  "claude-opus-5-6": price(4, 5, 0.2, 20),
  "claude-opus-5-5": price(4, 5, 0.2, 20),
  "claude-opus-5": price(5, 6.25, 0.5, 25),
  "claude-opus-4-8": price(5, 6.25, 0.5, 25),
  "claude-opus-4-7": price(5, 6.25, 0.5, 25),
  "claude-opus-4-6": price(5, 6.25, 0.5, 25),
  "claude-sonnet-5-6": price(2, 2.5, 0.1, 10),
  "claude-sonnet-5-5": price(2, 2.5, 0.1, 10),
  "claude-sonnet-5": price(2, 2.5, 0.2, 10),
  "claude-sonnet-4-6": price(3, 3.75, 0.3, 15),
  // For prompts up to 100,000 tokens; longer ones cost five times as much, far above what a question here sends.
  "claude-haiku-5-5": price(0.1, 0.125, 0.01, 0.5),
  "claude-haiku-4-5": price(1, 1.25, 0.1, 5),
};

/** The estimated cost in US dollars, or null when the model's price is not known. A dated id counts as its model. */
export function costOf(model: string, tokens: AiTokens): number | null {
  const found = PRICES[model.replace(/-\d{8}$/, "")];
  if (!found) return null;
  return (tokens.input * found.input + tokens.cacheRead * found.cacheRead + tokens.cacheWrite * found.cacheWrite + tokens.output * found.output) / 1_000_000;
}
