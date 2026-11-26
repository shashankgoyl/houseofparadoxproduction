import { getCloudflareContext } from "@opennextjs/cloudflare";

// SERVER ONLY. Safe access to the Cloudflare Workers context (bindings and
// request geo). Returns null outside Cloudflare, e.g. during `next build`.

/** Message shape accepted by the Cloudflare Email Sending `send_email` binding. */
export type CfEmailMessage = {
  from: string | { email: string; name?: string };
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string | { email: string; name?: string };
};
type CfEmailBinding = { send(message: CfEmailMessage): Promise<unknown> };

type Ctx = ReturnType<typeof getCloudflareContext>;

function context(): Ctx | null {
  try {
    return getCloudflareContext();
  } catch {
    return null;
  }
}

/** The EMAIL binding from wrangler.jsonc, if this code is running on Cloudflare. */
export function emailBinding(): CfEmailBinding | null {
  const env = context()?.env as unknown as { EMAIL?: CfEmailBinding } | undefined;
  return env?.EMAIL && typeof env.EMAIL.send === "function" ? env.EMAIL : null;
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

/** "Delhi, India" from Cloudflare's request geo data (falls back to the CF-IPCountry header). */
export function visitorLocation(req: Request): string | undefined {
  const cf = context()?.cf as { city?: string; country?: string } | undefined;
  const code = cf?.country || req.headers.get("cf-ipcountry") || "";
  const country = code && code !== "XX" && code !== "T1" ? (regionNames?.of(code) ?? code) : "";
  return [cf?.city, country].filter(Boolean).join(", ") || undefined;
}
