import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// The site is a single statically-rendered page plus one API route, so no
// incremental cache (R2/KV) is needed.
export default defineCloudflareConfig({});
