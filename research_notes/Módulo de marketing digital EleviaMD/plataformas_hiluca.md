# Hiluca and the landscape of AI marketing and ad-management platforms (research cutoff 2026-10-26)

## 1. What is Hiluca (Hi Luca)?

### Takeaway
Hi Luca (hiluca.com) is a "Marketing Operating System" from Hi Luca, Inc. (US entity) with Mexico City roots. Its production product, Luca Builder, turns one brief into many brand-locked creative variants, scores them, and launches them on Meta and Google. Agentic modules (Reel for UGC video, Search for Google Ads, Brand, Brain, Guide) are still in early access or development. It starts at USD 999/month, can invoice in MXN with SAT facturas, has no public API, and shows no customer testimonials.

### Cited Findings
- It describes itself as "The Marketing Operating System." The company is Hi Luca, Inc. (© 2026). Co-founder and CEO Marco Mendoza says the product came out of his decade on the client side and at the agency Wizerlink. Partner logos: Google for Startups and NVIDIA. — [hiluca.com](https://hiluca.com/)
- Founder lead: a Mexico City LinkedIn profile, Marco Mendoza Weffer, lists a "hi luca" experience entry. WizerLink appears on G2 as a performance-marketing agency headquartered in Mexico City since 2015. The tie between the profile and the CEO is likely but not fully confirmed. — [LinkedIn](https://mx.linkedin.com/in/marksumoto); [G2 seller page](https://g2.com/sellers/marco-mendoza)
- Builder workflow: (1) a structured brief covering audience, product, angle and hypothesis; (2) an "umbrella" idea with variants by platform, format and market; (3) generation at platform specs with automatic resizing; (4) the **Creative Graph** scores each variant against the account's historical performance before any budget is spent and shows its uncertainty; (5) **Launchpad** pushes approved variants to **Meta and Google**; (6) daily performance read-back into the Creative Graph. Other features: per-client workspaces, freelancer access, role-based permissions, 30-second voice-note feedback, keyboard-first UI. — [hiluca.com/product](https://hiluca.com/product)
- Claims to turn "one brief into hundreds of on-brand, compliance-checked variants" built from brand-locked templates and official imagery. Model and tool integrations: Gemini, Nano Banana, Kling, ElevenLabs, Seedance. It says it does not replace your DSP, CRM or DAM. — [hiluca.com](https://hiluca.com/)
- The product page describes no dedicated compliance-review engine, no standalone reporting dashboard, no API, no supported-language list and no customer logos or testimonials. — [hiluca.com/product](https://hiluca.com/product)
- In development, per the site: **Luca Brain** (shared brand, product and audience memory) and **Luca Guide** (P&L-aware test and kill recommendations). "Production-ready today. Brain and Guide layer on top." — [hiluca.com](https://hiluca.com/), [hiluca.com/product](https://hiluca.com/product)
- Experiments (early access, small cohort):
  - **Luca Reel**: UGC video ads for Meta, built from agents (BriefCompiler, Scriptwriter, "AndromedaValidator", CreativeDiversityLoop, Storyboard, HandoffPackager) using Veo 3.1 and Gemini TTS, with "21 LatAm [accent] options in PRD."
  - **Luca Search**: Google Search Ads run by an "agent squad" built directly on the Google Ads API plus SerpAPI.
  - **Luca Brand**: a 7-step brand framework, "bilingual by default."
  - Stack: Google ADK, Gemini Developer API, Gemini 3 Flash/Pro, Nano Banana 2.
  - No mention of TikTok or of health and regulated industries.
  — [hiluca.com/experiments](https://hiluca.com/experiments)
- Pricing (page read Oct 2026):
  - **Start**: USD 999/mo, month-to-month. Up to 3 workspaces, Meta and Google Launchpad, Creative Graph scoring, read-back, email and Slack support.
  - **Scale**: custom, annual. Unlimited workspaces, approvals and governance, SLA, dedicated onboarding. FAQ estimate: "low-to-mid four figures/month."
  - **Enterprise**: custom. SSO/SCIM, DPA/SCCs/LGPD addendum, audit logs, data residency. FAQ estimate: "high four to low five figures/month."
  - No free tier or trial. 90-day money-back guarantee tied to a Discovery call.
  - **MXN invoicing with SAT-compliant facturas and IVA** for customers in Mexico. Mentions GDPR, LGPD and LFPDPPP.
  — [hiluca.com/pricing](https://hiluca.com/pricing)
- A Spanish web search for "Hiluca IA marketing anuncios" returned nothing relevant: no reviews or press found. — [search, Oct 2026](https://www.g2.com/es/sellers/hibu)

### Inferences
- Hiluca looks like an early-stage startup, probably founded 2025–2026, with LatAm and Mexico DNA: MXN facturas, LFPDPPP, LatAm accents, bilingual by default. Its strength is mass creative variant production plus pre-spend scoring plus launch on Meta and Google. Its gaps for EleviaMD: no TikTok, no health-policy compliance layer, no API to embed, and USD 999/mo minimum, about MXN 18–20k (exchange rate assumed, not sourced).
- Its architecture (Gemini, Nano Banana, Veo, Kling, ElevenLabs over the Meta and Google Ads APIs, with a scoring graph) is close to what an in-house team could build. That makes it more useful as a reference design than as a vendor for a single brand.

### Gaps
- No independent reviews (G2, Capterra, Spanish press), funding information, customer count or case studies were found.
- The meaning of "compliance-checked" is undefined (brand rules or ad-platform policy?). Not verified.
- Spanish UI support is not explicitly stated.

## 2. Alternatives: function, AI creative, launch via API, automation, reporting, pricing, fit

### Takeaway
The market splits into four layers:
- **Native platform AI**: Meta Advantage+, Google PMax with Gemini assets, TikTok Symphony. Free, and increasingly does creative and targeting end-to-end.
- **Creative generators**: AdCreative.ai, Pencil, Canva. Make assets but mostly don't launch.
- **Cross-channel automation and media-buying layers**: Madgicx (Meta-only), Birch/Revealbot (rules), Smartly (enterprise, all networks), Optmyzr (Google).
- **Content and CRM suites**: Jasper, HubSpot Breeze, Semrush.

For a small Mexican health brand, the native tools plus a cheap rules or creative layer cover most needs. Smartly and Hiluca are priced for agencies and enterprises.

### Cited Findings
**Native platform AI**
- **Meta Advantage+**:
  - The Marketing API exposes GenAI creative features: Image Expansion, Text Generation (primary text and headline variants) and Background Generation for Advantage+ Catalog ads. Announced for all eligible advertisers on 2024-09-30. — [Meta for Developers](https://developers.facebook.com/blog/post/2024/09/30/implementing-generative-ai-api-features-for-ads-creative/)
  - Later Advantage+ additions include image-to-video and sticker CTAs, announced at Cannes. — [ContentGrip](https://www.contentgrip.com/meta-advantage-plus-gen-ai-tools/)
  - Brand kits (logos, palettes, fonts, tone of voice) are reported. — [Marketing-Interactive](https://www.marketing-interactive.com/meta-doubles-down-on-creative-automation-in-latest-ai-push)
  - The WSJ reported (secondhand coverage) that Meta aims for fully automated ads in 2026: product image or URL plus budget in, then AI-made creative, targeting and spend. — [Social Samosa](https://www.socialsamosa.com/news-2/meta-pushes-toward-fully-automated-advertising-future-9330538), [exchange4media](https://www.exchange4media.com/digital-news/meta-aims-to-fully-automate-advertising-with-ai-by-2026-144037.html)
  - The claim that "all ads will be AI-generated by 2026" is unsupported. — [Arcadian (unreliable)](https://www.arcadian.ai/blogs/news/meta-confirms-all-ads-will-be-ai-generated-by-2026)
- **Google Performance Max**:
  - Gemini generates long headlines and sitelinks; Imagen generates images. Identifiable people may not be generated (2024 announcements). — [Campaign Live](https://campaignlive.com/article/google-incorporates-gemini-performance-max/1862665), [Social Media Today](https://www.socialmediatoday.com/news/google-looks-enhance-ai-generated-performance-max-ads/708311/)
  - A 2026 guide says PMax generates text, images (Asset Studio), logos and auto-video using Gemini, Imagen and Veo. Parts are still US-only or English-first. Per-asset conversion reporting double-counts, and auto-video underperforms intentional video. — [Segwise](https://segwise.ai/blog/performance-max-ai-asset-generation)
- **TikTok Symphony Creative Studio**:
  - End-to-end creative generation: Voiceover Avatars with licensed actors in 30+ languages, Product Avatars, translation and dubbing, "Daily Video Generations," and ByteDance's Seedance/Dreamina 2.0 integrated. — [TikTok Ads blog](https://ads.tiktok.com/business/en-US/blog/tiktok-symphony-ai-creative-suite)
  - Spanish was among the dubbing languages at the 2024 launch. — [TechCrunch 2024](https://techcrunch.com/2024/06/17/tiktok-ads-and-branded-content-will-now-include-ai-avatars-of-creators-and-stock-actors)

**Creative generators**
- **AdCreative.ai**:
  - Starter about USD 20/mo annual (USD 39 monthly), 10 download credits.
  - Professional USD 125/mo annual (USD 249 monthly), 50 credits, video and UGC.
  - Ultimate USD 500/mo annual (USD 999 monthly).
  - Credits are spent on download, not generation. — [Hackceleration](https://www.hackceleration.com/labs/adcreativeai-pricing)
  - The Ultimate monthly price rose from USD 599 to USD 999 between late 2025 and early 2026. — [UsagePricing](https://usagepricing.com/blueprint/adcreative-ai)
  - Sources conflict on Starter: USD 25 or USD 39. — [Creatify review](https://creatify.ai/review/adcreative-ai)
- **Pencil (Brandtech Group)**:
  - Acquired by Brandtech, terms undisclosed, likely 2023. — [Campaign Live](https://www.campaignlive.com/article/brandtech-group-acquires-ai-ad-generator-pencil/1826457)
  - Generates and scores creative with brand-rule governance but does not launch campaigns. Core USD 14/mo (USD 11 annual), Growth USD 55/mo (USD 44 annual), Pro custom (Aug 2026). — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- **Canva**: the Connect API's Brand Template plus Autofill APIs generate designs from brand templates programmatically (check dataset, run an async autofill job, poll for the result). It **requires Canva Enterprise** for the developer and every user. There is an n8n node, and brand template IDs are migrating to a new format. — [canva.dev autofill guide](https://canva.dev/docs/connect/autofill-guide), [canva.dev API ref](https://www.canva.dev/docs/connect/api-reference/autofills), [n8n blog](https://www.canva.dev/blog/developers/automate-canva-with-n8n/)

**Automation and media buying**
- **Madgicx**:
  - Meta-only (Facebook and Instagram). — [Superscale](https://superscale.ai/alternatives/madgicx/pricing)
  - Pricing by spend tier, roughly USD 99–329/mo, shown only after connecting an account. Tracking Pro attribution add-on USD 49/mo. — [Rework, Aug 2026](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
  - Capterra lists Pro at USD 99/mo. — [Capterra](https://www.capterra.com/p/182983/Madgicx/pricing)
  - It adjusts targeting and spend within guardrails ("partial autonomy"). — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- **Birch (formerly Revealbot)**:
  - Priced by ad spend: Essential about USD 45–49/mo and Pro about USD 91–99/mo at the USD 10k/mo spend bracket (Aug 2026), 14-day trial. **Automated rules only on Pro.** Enterprise custom. Server-side tracking (Hub Gateway) priced separately by events. — [Atria](https://www.tryatria.com/blog/revealbot-pricing), [Ryze AI](https://www.get-ryze.ai/blog/birch-revealbot-pricing-2026)
- **Smartly**:
  - Autonomous paid-media management: generates variants and reallocates budget across Meta, Google, TikTok, Pinterest, Snapchat, Amazon, Reddit, Spotify, YouTube and CTV. Custom pricing, reported minimum about USD 4–5k/mo. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
  - AI Studio, launched 2025, produced 1.9M assets for 260+ customers (vendor-reported). No self-serve tier. — [Superscale](https://superscale.ai/alternatives/smartly)
- **Optmyzr**: Rule Engine pushes bid, budget and structure changes on Google, Microsoft and Amazon Ads. No public prices. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- **SEO.ai**: builds and optimizes Google Ads alongside SEO content, with optional auto-publish. USD 149–299/mo. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)

**Content and CRM suites** — all from [Rework, Aug 2026](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- **Jasper**: content and brand-voice agents, plus a GEO agent added June 2026. Does not launch ads. Pro USD 69/seat/mo (USD 59 annual).
- **HubSpot Breeze**: Prospecting and Customer agents with outcome-based pricing (USD 1 per qualified lead, USD 0.50 per resolved conversation). Requires a Hub subscription (Starter USD 20/seat/mo). Does not launch ads.
- **Agent builders**: Lindy (USD 29.99–199.99/user/mo) and Gumloop (USD 37/mo plus an 8% orchestration fee) run whatever workflows you build on them.

**Health and wellness constraints that affect every tool on Meta**
- Most health and wellness advertisers get "partial" restrictions on lower-funnel optimization. "Full" restrictions apply mainly to brands linking to sensitive properties such as patient portals. Custom audiences, lookalikes and custom conversions with sensitive names were disabled, including previously approved ones (mid-2025). — [Jetfuel](https://jetfuel.agency/meta-health-wellness-ad-restrictions-2026/), [Pixelflow docs](https://docs.pixelflow.so/what-are-meta-s-health-and-wellness-restrictions-and-how-do-they-affect-tracking-ce3t3)
- One unconfirmed vendor report: from April 2026, Meta recategorizes weight-loss brands as "Health & Wellness – Other," which may disrupt pixel tracking, audiences and dynamic ads. — [N365](https://n365group.com/dk/indsigter/meta-is-restricting-data-sharing-for-weight-loss-brands-in-april-2026-heres-what-you-need-to-know/)
- Weight-loss ads must target 18+ and may not show before/after comparisons. One source says the ban now also covers "implied transformations." — [Accelerated Digital Media](https://www.accelerateddigitalmedia.com/insights/guide-to-social-media-health-ad-restrictions-2026/)

### Inferences
- Fit for EleviaMD (Mexico, health, about 3 networks, small team):
  - **High**: the native tools (Advantage+, PMax, Symphony), which are free and support Spanish in large part; Birch Pro (cheap rules engine, Meta, Google and TikTok per its positioning); Canva (team plan for design, but the API needs Enterprise).
  - **Medium**: AdCreative.ai (cheap static creative, credit limits); Madgicx (Meta-only).
  - **Low**: Smartly (minimum spend and price); Hiluca (USD 999, no TikTok, no API, early stage); HubSpot, Jasper and Semrush for paid media specifically.
- None of the third-party tools surfaced has a health-policy (COFEPRIS or Meta health) compliance layer. That layer is EleviaMD's opportunity, and a requirement, to build in-house.

### Gaps
- Semrush (AI ads toolkit), HubSpot's ad-specific features, and Spanish-language support for Madgicx, Birch, AdCreative and Smartly were not verified in this session.
- Birch's current network coverage (TikTok, Google) was not re-verified from bir.ch.
- No official Meta 2026 newsroom confirmation of the fully automated ad product was found.
- Google agentic features for 2026 (for example, Google Ads agents) were not found in search.
- No G2 or Capterra review scores were collected.

## 3. Must-have feature set and what differentiates leaders

### Takeaway
Tools now commonly share: brief or prompt to multi-variant AI creative (image, copy, increasingly video and UGC avatars), automatic sizing to placement specs, direct launch via platform APIs, rules or AI-driven budget and kill automation, and per-creative performance read-back. Leaders stand out through closed-loop creative scoring tied to historical performance, brand governance, cross-network coverage and agentic autonomy within guardrails.

### Cited Findings
- Hiluca's loop (brief, variants, pre-spend score, launch, daily read-back) and its roadmap (shared brand memory, P&L-aware kill recommendations) reflect the "creative graph" pattern. — [hiluca.com/product](https://hiluca.com/product)
- Smartly differentiates on breadth across 10+ networks and automatic budget reallocation. Pencil differentiates on brand-rule checks for every asset. Madgicx and Optmyzr offer guardrailed autonomy. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- Rules engines are still core value, but gated in paid tiers (Birch Pro). — [Ryze AI](https://www.get-ryze.ai/blog/birch-revealbot-pricing-2026)
- Measurement and attribution is a recognized weak spot of native AI: PMax double-counts conversions per asset. Separate tracking add-ons (Madgicx Tracking Pro, Birch Hub Gateway) exist to fill it. — [Segwise](https://segwise.ai/blog/performance-max-ai-asset-generation), [Ryze AI](https://www.get-ryze.ai/blog/birch-revealbot-pricing-2026)
- The video and UGC avatar generation leaders are native: TikTok Symphony avatars in 30+ languages, Meta image-to-video, and Veo in PMax and Hiluca Reel. — [TikTok](https://ads.tiktok.com/business/en-US/blog/tiktok-symphony-ai-creative-suite), [ContentGrip](https://www.contentgrip.com/meta-advantage-plus-gen-ai-tools/), [hiluca.com/experiments](https://hiluca.com/experiments)

### Inferences
- Must-have list for the EleviaMD module:
  1. Brand kit and brief templates.
  2. AI copy and image variants in Mexican Spanish.
  3. A pre-publication policy and compliance checker for health claims, before/after rules and sensitive naming of audiences and events.
  4. Push to Meta, Google and TikTok via their APIs, possibly as PAUSED drafts for human approval.
  5. A rules engine (CPA thresholds, kill and scale).
  6. Unified reporting tied to first-party subscription revenue from Supabase. This also works around Meta's health limits on lower-funnel signals.
- The leaders' advantage, a performance-scored creative library, is something EleviaMD can replicate cheaply because it owns the subscription and LTV data, which outside tools lack.

### Gaps
- No quantitative benchmark comparing tool lift was found.

## 4. APIs and embeddable components for a Next.js/Supabase app

### Takeaway
Integrate with the platform APIs (Meta Marketing API including its GenAI creative endpoints, Google Ads API, TikTok) plus generation-model APIs (Gemini, Imagen, Veo, Nano Banana, ElevenLabs, Kling, Seedance). Use Canva Autofill only if on Enterprise. Most SaaS ad tools (Hiluca, Madgicx, Smartly, AdCreative) document no public embeddable API, so they are buy-and-use-separately options, not components.

### Cited Findings
- The Meta Marketing API exposes Image Expansion, Text Generation and Background Generation. — [Meta for Developers](https://developers.facebook.com/blog/post/2024/09/30/implementing-generative-ai-api-features-for-ads-creative/)
- Hiluca's own agents are built on the Google Ads API, Google ADK and the Gemini Developer API. It lists no public API. — [hiluca.com/experiments](https://hiluca.com/experiments), [hiluca.com/product](https://hiluca.com/product)
- Canva Connect Autofill API: async job flow, Enterprise required, n8n node available. — [canva.dev](https://canva.dev/docs/connect/autofill-guide)
- Workflow and agent platforms (Lindy, Gumloop) connect arbitrary tools and could orchestrate. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-digital-marketing-2026)
- No API was mentioned in the third-party pricing sources for AdCreative.ai. — [Hackceleration](https://www.hackceleration.com/labs/adcreativeai-pricing)

### Inferences
- Recommended split:
  - **Build**: brief and brand kit, compliance checker, approval workflow, Supabase-tied reporting and LTV, rules engine, and the creative library with scoring.
  - **Integrate via API**: Meta, Google and TikTok marketing APIs; Gemini, Imagen and Nano Banana for images; Veo, Kling or Seedance for video; ElevenLabs for voice.
  - **Use natively**: Advantage+, PMax and Symphony inside each platform.
  - **Optionally buy**: Birch Pro (cheap rules and reporting) or AdCreative Starter while the module matures.

### Gaps
- The following were not verified this session:
  - The TikTok Marketing API's support for Symphony creative endpoints.
  - Whether AdCreative.ai, Madgicx and Birch offer public APIs.
  - Whether HubSpot or Semrush have ad-launch APIs.
  - Google Ads API access for PMax asset generation.
