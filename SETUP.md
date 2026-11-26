# House of Paradox — setup guide

Next.js 16 · React 19 · Tailwind CSS 3 · Framer Motion · Supabase · Resend · Cloudflare Workers + Email Service

## Run it on your computer

Requires Node.js 20.9 or newer (`node -v`).

```powershell
npm install
npm run dev        # http://localhost:3000
npm run build      # production build check
npm run lint
```

Credentials go in `.env.local` (never committed). Create it once with `Copy-Item .env.example .env.local`, then fill it in. `.env.example` explains every variable.

## 1. Supabase: store every enquiry

1. ✅ Already done: the `contact_submissions` table exists in the **HOP** project (`supabase/contact_submissions.sql` is kept for reference).
2. Project Settings → **API Keys**: copy the **Project URL** into `SUPABASE_URL`, and the **secret** key (`sb_secret_…`, or the legacy `service_role` key) into `SUPABASE_SECRET_KEY`.
3. Enquiries appear in **Table Editor → contact_submissions**. Use the `status` column (`new`, `contacted`, `won`, `lost`, `spam`) and `notes` to track leads.

The table has row-level security on and no public policies, so only the website's server can write to it and nobody can read it from the browser.

## 2. Email notification for every enquiry (Resend)

Already set up in Resend:
- Domain **houseofparadoxproduction.com** added (region ap-northeast-1, no tracking).
- Send-only API key **houseofparadox-website-contact-form**, restricted to that domain → put it in `RESEND_API_KEY`.
- Emails go **to** tushar@houseofparadoxproduction.com and come **from** `website@houseofparadoxproduction.com` (both set in `src/config/site.ts`).

DNS is on Namecheap (BasicDNS, Mail Settings = Custom MX). ✅ All records added:
- Mailbox (Private Email): MX `@` → mx1/mx2.privateemail.com, SPF TXT `@` `v=spf1 include:spf.privateemail.com ~all`, DKIM `privateemail._domainkey`.
- Resend: DKIM `resend._domainkey`, MX + SPF TXT on `send`, CNAME `rsend`.
- DMARC `_dmarc` `v=DMARC1; p=none;` (monitoring only).

Full list for reference:

| Type | Name / Host | Value | Priority |
|---|---|---|---|
| TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDRUnJ3HuMzAOhnKtE0cfed/DK6EqnUvfkBwvjnR+s8DLqoKPRiDLFQTFdMRXu1E2HG90mvI9cd8icfH94OFB1UEOSk571oDQX8vDidsdtFpTsup30R9X/61imnqLDMkR4NNFlTSy+wWD0p1HeaL6ZEFAGgrnkAEGfobz7LaP506wIDAQAB` | |
| MX | `send` | `feedback-smtp.ap-northeast-1.amazonses.com` | 10 |
| TXT | `send` | `v=spf1 include:amazonses.com ~all` | |
| CNAME | `rsend` | `send.forge.rmta.net` | |
| TXT (recommended) | `_dmarc` | `v=DMARC1; p=none;` | |

These records live on the `send` / `rsend` / `resend._domainkey` subdomains, so they don't affect your normal mailbox for @houseofparadoxproduction.com.
Until the domain shows **Verified**, emails can't send; enquiries are still saved in Supabase.

Hitting **Reply** on a notification replies straight to the visitor.

If Supabase or email fails, the other one still captures the lead. The visitor only sees an error if both fail.

## 2b. Get a Quote builder + auto-reply

- The contact form is a 5-step brief builder: service → date & city → budget → brief & reference links → contact details.
- Edit budget ranges, city suggestions and service hints in `src/content/quote.ts`.
- Every brief is saved to Supabase with all fields (`phone`, `company`, `shoot_date`, `date_flexible`, `city`, `budget`, `reference_links`, `auto_reply_sent`).
- Tushar gets the full brief by email (tap-to-call / WhatsApp / reference links). Replying answers the visitor.
- The visitor instantly gets a branded thank-you from `hello@houseofparadoxproduction.com` (replies go to Tushar) with their brief summary and a WhatsApp button.
  For safety it only repeats the options they picked, never their typed message or links, and is limited to 3 per email address per 15 minutes.

## 3. Cloudflare (hosting + email)

The site runs on **Cloudflare Workers** via OpenNext (`wrangler.jsonc`, `open-next.config.ts`).

| Command | What it does |
|---|---|
| `npm run dev` | Local development (uses `.env.local`) |
| `npm run preview` | Build and run on the real Workers runtime locally (uses `.dev.vars`) |
| `npm run deploy` | Build and deploy to Cloudflare from your computer |

Email:
- **Tushar's new-enquiry alert** → Cloudflare Email Sending (free to *verified destination addresses*), with Resend as automatic fallback.
- **Visitor thank-you** → Resend (Cloudflare's free plan can't email arbitrary visitors).
- **Incoming mail** to @houseofparadoxproduction.com → Cloudflare Email Routing → forwarded to Tushar's inbox.

Worker settings (Workers & Pages → houseofparadoxproduction → Settings → Variables and Secrets):

| Name | Type | Value |
|---|---|---|
| `SUPABASE_URL` | set in `wrangler.jsonc` | `https://jmlznaidvmnfrkwnlgud.supabase.co` |
| `SUPABASE_SECRET_KEY` | Secret | Supabase secret key |
| `RESEND_API_KEY` | Secret | Resend send-only key |
| `CONTACT_NOTIFY_TO` | Text | The **verified destination address** that receives enquiry alerts (e.g. Tushar's Gmail) |
| `NEXT_PUBLIC_GA_ID` etc. | **Build** variable | Optional analytics IDs (baked in at build time) |

### Moving from Netlify to Cloudflare (one-time, in this order — no downtime)

**A. Deploy the Worker**
1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → GitHub → `shashankgoyl/houseofparadoxproduction`.
2. Project name `houseofparadoxproduction`. Build command `npx opennextjs-cloudflare build`. Deploy command `npx opennextjs-cloudflare deploy`.
3. After the first deploy: add the secrets/variables in the table above, then **Deployments → Retry/Redeploy**.
4. Open the `houseofparadoxproduction.<your-subdomain>.workers.dev` URL and check the site.
   From now on every `git push` to `main` deploys automatically (like Netlify did).

**B. Move DNS to Cloudflare** (website and email keep working throughout)
1. Cloudflare → **Add a domain** → `houseofparadoxproduction.com` → Free plan. Let it import records, then confirm these exist (add any that are missing, all **DNS only / grey cloud** except the website ones):

   | Type | Name | Content | Priority |
   |---|---|---|---|
   | A | `@` | `75.2.60.5` (Netlify, temporary) | |
   | CNAME | `www` | `houseofparadoxproduction.netlify.app` (temporary) | |
   | MX | `@` | `mx1.privateemail.com` (temporary) | 10 |
   | MX | `@` | `mx2.privateemail.com` (temporary) | 10 |
   | TXT | `@` | `v=spf1 include:spf.privateemail.com ~all` (changed in step D) | |
   | TXT | `privateemail._domainkey` | (existing Private Email DKIM) | |
   | TXT | `resend._domainkey` | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDRUnJ3HuMzAOhnKtE0cfed/DK6EqnUvfkBwvjnR+s8DLqoKPRiDLFQTFdMRXu1E2HG90mvI9cd8icfH94OFB1UEOSk571oDQX8vDidsdtFpTsup30R9X/61imnqLDMkR4NNFlTSy+wWD0p1HeaL6ZEFAGgrnkAEGfobz7LaP506wIDAQAB` | |
   | MX | `send` | `feedback-smtp.ap-northeast-1.amazonses.com` | 10 |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` | |
   | CNAME | `rsend` | `send.forge.rmta.net` (DNS only) | |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` | |
2. Namecheap → Domain List → `houseofparadoxproduction.com` → **Nameservers → Custom DNS** → paste the two nameservers Cloudflare shows → save.
3. Wait until Cloudflare shows the domain as **Active** (minutes to a few hours).

**C. Point the domain at the Worker**
1. Workers & Pages → `houseofparadoxproduction` → **Settings → Domains & Routes → Add → Custom domain**: `houseofparadoxproduction.com`, then again for `www.houseofparadoxproduction.com`.
   If Cloudflare says a record already exists, delete the Netlify `A @` / `CNAME www` records in DNS first, then add the custom domain.
2. Check https://houseofparadoxproduction.com loads (now served by Cloudflare).

**D. Incoming email → Cloudflare Email Routing**
1. **Compute → Email Service → Email Routing → Destination addresses** → add Tushar's inbox (e.g. Gmail) → click the verification link in that inbox.
2. **DNS → Records**: delete the two `mx1/mx2.privateemail.com` MX records (do step 3 immediately after).
3. **Email Routing → Onboard domain** → `houseofparadoxproduction.com`. Cloudflare adds its MX + DKIM records.
4. **Routing rules**: `tushar@` → Tushar's inbox, `hello@` → Tushar's inbox, and optionally **Catch-all** → Tushar's inbox.
5. **DNS → Records**: change the root SPF TXT to `v=spf1 include:_spf.mx.cloudflare.net ~all` (only one `v=spf1` record may exist on `@`).
6. Send a test email to tushar@ and hello@ from another account.
   Keep the Namecheap Private Email subscription for a week (mail sent to the old servers still lands there), then cancel it.

**E. Outgoing alert → Cloudflare Email Sending**
1. **Compute → Email Service → Email Sending → Onboard domain** → `houseofparadoxproduction.com` (adds records on `cf-bounce`; your existing DMARC is kept).
2. Make sure `CONTACT_NOTIFY_TO` on the Worker is the **verified destination address** from D1 (free plan rule), then redeploy.
3. Submit a test brief on the site: the alert arrives via Cloudflare, the visitor gets the Resend thank-you, and the row appears in Supabase.

**F. Retire Netlify** — after a few days of everything working: delete `netlify.toml` from the repo (`git rm netlify.toml`, commit, push), then delete the Netlify site. Until then Netlify keeps building as a safety net.

**Sending as tushar@ from Gmail (optional):** Gmail → Settings → Accounts → *Send mail as* → add `tushar@houseofparadoxproduction.com` → SMTP server `smtp.resend.com`, port 465 (SSL), username `resend`, password = a Resend API key with sending access.

## 4. Analytics (optional, all free)

| Tool | What you get | Variable |
|---|---|---|
| Google Analytics 4 | Visitors, cities and countries, devices, traffic sources, pages, and form enquiries as conversions (`generate_lead`) | `NEXT_PUBLIC_GA_ID` (G-XXXXXXX) |
| Microsoft Clarity | Heatmaps, session recordings, rage clicks, scroll depth | `NEXT_PUBLIC_CLARITY_ID` |
| Google Search Console | Google searches that show your site, rankings, indexing problems | `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (or verify by DNS) |

Each one stays off until its variable is set. After adding Search Console, submit `https://houseofparadoxproduction.com/sitemap.xml` there.

## Things to fill in

- `src/config/site.ts` → social profile URLs (icons stay hidden until set).
- Real portfolio images (Work section) and real testimonials/stats.

## 5. AEO / GEO: being found and quoted by Google and AI assistants

Already built into the site:
- **FAQ section** (`src/content/faqs.ts`) with self-contained answers, also published as FAQPage data.
- **Connected schema.org graph**: business, founder (Tushar), website, page, 6 services and FAQs.
- **`/llms.txt`**: a plain-text summary for AI assistants, generated from the same data.
- **robots.txt** explicitly allows Google, Bing, ChatGPT, Perplexity, Claude, Gemini, Apple and Meta crawlers.
- Local signals: Delhi / IN-DL geo tags, local keywords, areaServed.

Off-site steps that matter most (only you can do these):
1. **Google Business Profile** (business.google.com): the biggest factor for "photographer near me" and Maps. Use the exact same name, phone and website as the site.
2. **Bing Webmaster Tools** (bing.com/webmasters): import from Search Console and submit the sitemap. ChatGPT search and Copilot draw on Bing's index.
3. **Google Search Console**: submit `/sitemap.xml`.
4. Fill in the social URLs in `src/config/site.ts`. They become `sameAs` links that tie your profiles to one entity.
5. Collect **real Google reviews**, and get listed on directories (Justdial, WedMeGood, Sulekha) with identical name, phone and website.
6. Add FAQs with your **real price ranges and turnaround times**. AI answers favour concrete numbers.
