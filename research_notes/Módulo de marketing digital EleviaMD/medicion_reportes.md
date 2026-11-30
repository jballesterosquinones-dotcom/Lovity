# Measurement, Attribution and Reporting for EleviaMD's Marketing Module (status as of Oct 2026)

Context: EleviaMD, a subscription telehealth business in Mexico. Plans are $0, $590, $3,000 and $4,500 MXN/month on 3/6/12-month terms. Funnel: ad → landing page / free evaluation form (Supabase `leads`) → account → consultation → paid membership (Mercado Pago). There is already an internal CRM.
Research done 2026-10-26. About 15 tool calls. Many sources are vendor blogs, flagged where relevant.

## 1. KPI framework: formulas and targets for subscription health

### Takeaway
Build the module in two layers. The **platform layer** covers CPM, CTR, CPC, CPL and cost per evaluation, consultation and subscriber, per channel and campaign. The **business layer** comes from EleviaMD's own database: blended CAC by plan, MER, LTV by plan and term, LTV:CAC, CAC payback and cohort retention. The business layer is the "source of truth" because platforms overlap and over-claim conversions. Common targets are LTV:CAC ≥ 3:1 and CAC payback ≤ 12 months, ideally 5–7 months. Those come from SaaS and DTC practice, so they are directional for telehealth.

### Cited Findings
- A healthy LTV/CAC is generally 3:1 or higher. The 3:1 benchmark traces back to David Skok's SaaS Metrics 2.0 framework — [Enrich Labs, CAC guide 2026](https://www.enrichlabs.ai/blog/customer-acquisition-cost-complete-guide-2026)
- CAC payback: Stripe guidance, as relayed by Enrich Labs, is ≤12 months healthy for SaaS and ~5–7 months for top performers — [Enrich Labs](https://www.enrichlabs.ai/blog/customer-acquisition-cost-complete-guide-2026)
- Benchmarkit 2025 segment payback figures: SMB-focused 8–12 months is "good", mid-market 14–18, enterprise 18–24 — [Rework, LTV:CAC benchmark](https://resources.rework.com/fr/libraries/pipeline-management/ltv-cac-ratio)
- A business with a great 4:1 LTV:CAC but a 24-month payback runs out of cash before the LTV materializes. Payback must be tracked alongside the ratio — [Brenton Way CAC payback calculator](https://brentonway.com/tools/cac-payback-calculator)
- Consumer subscriptions can reach 2–4 month paybacks for replenishable products. <12 months is generally healthy — [easysubscription.io glossary](https://easysubscription.io/glossary/customer-acquisition-cost) (vendor glossary, low authority)
- Some aggregator pages cite a median SaaS LTV:CAC of 3.2:1 (OpenView) and an 18-month median payback in 2024 (KeyBanc). The primary reports could not be verified — [stealthagents LTV:CAC](https://stealthagents.com/research/startup-ltv-to-cac-ratio-benchmarks-2026), [stealthagents payback](https://stealthagents.com/research/startup-cac-payback-period-benchmarks-2026) (treat as unverified)
- MER = total revenue ÷ total marketing spend. It is a top-down efficiency measure that does not depend on platform attribution. One guide cites a "healthy" MER of 3.5–5.0 for scaling DTC brands in 2026 (unverified, ecommerce-oriented) — [admetrics, attribution statistics 2026](https://www.admetrics.io/post/marketing-attribution-statistics-dtc-ecommerce-64754)
- Meta, Google and TikTok often claim credit for the same customer, so summed platform conversions overcount. The recommended check is total new customers ÷ total spend (blended CAC), reconciled with MER — [admetrics](https://www.admetrics.io/post/marketing-attribution-statistics-dtc-ecommerce-64754); [Flighted, how to calculate DTC CAC](https://www.flighted.co/blog/how-to-calculate-cac-for-your-dtc-brand-with-formula)
- Telehealth retention anchors (different definitions and populations):
  - LifeMD management reported >80% of GLP-1 starters still patients after 90 days (Q1 2024 earnings, company-reported) — [TipRanks/The Fly](https://www.tipranks.com/news/the-fly/lifemd-reports-q1-eps-19c-consensus-15c)
  - A 2026 Withings survey of connected-scale GLP-1 users reports a 10-month median time on treatment, and 88% of stoppers would restart. The sample is self-selected — [Withings GLP-1 survey 2026](https://www.withings.com/pages/glp-1-survey-2026-report)
  - A 12-month JMIR study of a remote GLP-1 program notes high withdrawal rates that limit generalizability — [JMIR Formative Research 2025](https://formative.jmir.org/2025/1/e72577)

### Inferences
- **Standard formula definitions** (textbook definitions, not from one source):
  - CPM = spend ÷ impressions × 1,000
  - CTR = clicks ÷ impressions
  - CPC = spend ÷ clicks
  - CPL = spend ÷ leads (evaluation form submissions in `leads`)
  - Cost per qualified evaluation = spend ÷ qualified evaluations
  - Cost per account = spend ÷ accounts created
  - Cost per consultation = spend ÷ consultations completed (track booked vs attended separately)
  - CAC (paid) = spend ÷ new paying subscribers
  - Fully-loaded CAC adds agency, creative, tools and free-consultation clinician cost
  - CAC by plan = spend attributed to the cohort ÷ new subscribers of that plan. Allocate by attributed source, or use blended CAC by plan mix.
  - Step conversion rates: lead→account, account→consultation, consultation→paid, lead→paid
  - Freemium-to-paid = $0-plan users who upgrade within N days ÷ $0-plan users
  - ROAS (platform) = platform-attributed revenue ÷ platform spend
  - MER = total new + recurring revenue ÷ total marketing spend. Also track **aMER / new-customer MER** = first-payment revenue from new subscribers ÷ spend.
  - LTV (gross margin) = ARPU monthly × gross margin % ÷ monthly churn. Or better, the empirical cumulative margin per cohort at months 3/6/12.
  - LTV:CAC = LTV ÷ CAC
  - CAC payback (months) = CAC ÷ (monthly ARPU × gross margin %)
  - Churn: logo churn = subscribers lost in month ÷ subscribers at start of month. Revenue churn uses MRR.
- **Prepaid terms change the math.** For 3/6/12-month terms, report both the **cash collected upfront** (cash payback can be immediate on a 12-month prepaid plan) and **MRR-normalized** values (e.g., a 12-month plan ÷ 12). Measure churn as **renewal rate at term end**, not as monthly churn. This needs Mercado Pago payment/subscription status mirrored into Postgres.
- The $0 plan should be its own cohort type. Its value is upgrade rate and time-to-upgrade, not revenue. The CAC that matters is cost per *paid* subscriber, counting $0 users as a funnel step.
- Example with assumed numbers (not data): a $3,000 MXN/month plan at 70% gross margin gives $2,100 contribution/month. A 12-month payback target implies max CAC ≈ $25,200 MXN. A 3:1 target with a 12-month expected lifetime implies CAC ≤ $8,400 MXN. The module should compute these "max allowable CAC" lines per plan, so the CMO sees headroom.
- Weekly cohort retention curves (by acquisition month × plan × channel) are the core retention view. Renewal rates at month 3/6/12 matter most given the term structure.

### Gaps
- No reliable published benchmark for monthly churn or renewal rates of Mexican (or LatAm) subscription telehealth. US GLP-1 anchors are not comparable.
- No telehealth-specific CPL or CAC benchmarks for Mexico were found. Mexican Meta/Google CPMs were not researched.
- ProfitWell/Paddle, ChartMogul and Baremetrics primary benchmark pages were not fetched in this pass. The benchmarks above come from aggregators.

## 2. Tracking setup: pixels, server-side APIs, dedup, offline conversions, UTMs and click IDs

### Takeaway
Use browser tags plus server-side events from Next.js route handlers or server actions: Meta Pixel + Conversions API, Google tag + enhanced conversions / Data Manager API, TikTok Pixel + Events API. Dedupe with one shared `event_id` generated once per action. Store click IDs (gclid/gbraid/wbraid, fbclid → `fbc`, `_fbp`, ttclid, `_ttp`) and UTMs on the lead row at form submission. Push downstream stages (qualified lead, consultation, subscription with value) back to each platform from the database. **Important 2026 change:** Google offline conversion and enhanced-conversions-for-leads uploads moved to the **Data Manager API** (from 15 June 2026, per a third-party source). The legacy Google Ads API upload path is blocked for non-allowlisted tokens.

### Cited Findings
- **Meta deduplication:**
  - Meta's recommended method is matching `event_name` + `event_id` (Pixel `eventID` = CAPI `event_id`) — [Meta for Developers: Handling duplicate Pixel and CAPI events](https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events)
  - Events dedupe only if they arrive within 48 hours of the first event with that ID — [Meta for Developers](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events)
  - Dedup only works browser→server. Two browser-only or two server-only identical events are not deduplicated — [Meta for Developers](https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events)
  - Fallback: `fbp` and/or `external_id` + event name (weaker) — [pixelflow.so](https://pixelflow.so/learn/meta-capi/deduplication)
  - Most common failure: browser and server each generating their own random ID. Use one ID (e.g., order number) shared by both — [aimerce](https://www.aimerce.ai/blogs/how-to-fix-event-id-deduplication-errors-in-meta-events-manager); [Relevant Audience](https://www.relevantaudience.com/facebook-ads/meta-pixel-and-conversions-api-guide/)
  - Event names are case-sensitive — [Cometly](https://www.cometly.com/post/how-do-i-deduplicate-facebook-pixel-and-conversion-api-events)
- **TikTok:**
  - Send the same `event_id` through both Pixel and Events API. TikTok keeps the first event received. Pixel ID, event name and event_id must match — [TikTok Ads help: event deduplication](https://ads.tiktok.com/help/article/event-deduplication)
  - TikTok recommends including the `_ttp` cookie. If no event_id comes via Events API but `_ttp` does, it tries `_ttp`-based dedup — [TikTok Ads help](https://ads.tiktok.com/resources/help/article/event-deduplication)
  - Dedup windows are reported inconsistently: a 48-hour window, and also 5 minutes for merge in an Adobe integration guide. Verify in current TikTok dev docs — [TAGGRS](https://taggrs.io/docs/server-side-tracking/tiktok/event-deduplication); [TikTok Adobe eAPI guide](https://ads.tiktok.com/help/article/tiktok-adobe-eapi-implementation-guide?lang=ar)
- **Google:**
  - Google calls GCLID-only offline conversion import a legacy feature. It recommends enhanced conversions for leads, which add hashed first-party data such as email to GCLID — [Google Ads Help: About offline conversion imports](https://support.google.com/google-ads/answer/2998031?hl=en-001); [Google Ads Help: About enhanced conversions for leads](https://support.google.com/google-ads/answer/15713840?hl=en)
  - Google reports a median 10% increase in conversions when advertisers use first-party data alongside GCLIDs vs standard offline imports. Include GCLIDs whenever possible — [Google Ads Help](https://support.google.com/google-ads/answer/2998031?hl=en-001)
  - Data Manager is Google's recommended setup/upgrade path. It accepts GCLID and user-provided data as match keys, and Google says to use the Data Manager API for current and future offline conversion / EC-for-leads uploads — [Google Ads Help: Upgrade OCI to EC for leads](https://support.google.com/google-ads/answer/14274408?hl=en)
- **Google 2026 changes and windows** (third-party, dated Oct 2026: [Relevant Audience, OCI guide](https://www.relevantaudience.com/google-ads-en/google-ads-offline-conversion-import-guide/)):
  - April 2026: EC for web and EC for leads merged into one setting.
  - 15 June 2026: OCI / EC-for-leads uploads blocked in the Google Ads API except allowlisted legacy tokens. Tokens with no requests Jan–Jun 2026 were not allowlisted.
  - GCLID retained 90 days. EC-for-leads matched uploads up to 63 days after the click. Adjustments/retractions up to 55 days.
  - Data Manager PostgreSQL/BigQuery connectors import the last 14 days on every run.
  - Upload at least daily for value-based bidding. Run 1–2 conversion cycles before making the action primary. Allow ~6 weeks of value data for tROAS.
  - Use one conversion action per funnel stage and set the bidding stage as primary.
  - Dedup by conversion name + time + identifier.
  - Upload files support Ad User Data / Ad Personalization consent columns.
  - The exact 15 June 2026 date is not confirmed on a Google page.

### Inferences
- **Recommended Next.js architecture:**
  1. **Middleware/landing step.** On first page load, read UTMs and click IDs from the URL and persist them in a first-party cookie (e.g., 90 days). Construct Meta's `fbc` from `fbclid` and read the `_fbp` and `_ttp` cookies.
  2. **Form submit (server action).** Insert into `leads` with columns `utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid, gbraid, wbraid, fbclid, fbc, fbp, ttclid, ttp, landing_url (path only), referrer, user_agent, ip (hashed or transient), consent flags, event_id, first_touch_at`. Fire the browser Pixel `Lead` with the same `event_id`, and send the server event to Meta CAPI and TikTok Events API.
  3. **Downstream events from Supabase.** Database triggers or webhooks (Mercado Pago payment/subscription webhooks, consultation status changes) write to an `marketing_events` outbox table. A worker (Supabase Edge Function or cron) sends `QualifiedLead`, `ConsultationCompleted` and `Subscribe` with `value`/`currency=MXN` to Meta CAPI (`action_source=system_generated` or `website`), TikTok Events API and the Google Data Manager API. Record send status and response per platform for auditing and retries.
  4. **Identity keys.** Send SHA-256-hashed, normalized email/phone (E.164 +52) and `external_id` (the internal user UUID) to raise match rates. Never send names of conditions or plans.
- **Value-based bidding.** Send subscription value as predicted or first-term value, e.g., plan monthly price × expected months, or the cash collected for the prepaid term, rather than raw price. Use refunds/retractions (Google adjustments within 55 days) for cancellations.
- **UTM convention** (proposed): lowercase, hyphenated, fixed vocabularies.
  - `utm_source` = meta | google | tiktok | email | whatsapp | referral
  - `utm_medium` = paid-social | paid-search | display | organic-social
  - `utm_campaign` = `{yyyymm}-{objective}-{audience}-{offer}`
  - `utm_content` = `{creative-id}-{format}`
  - `utm_term` = keyword or ad set
  - Use dynamic macros ({{campaign.id}}, {{adset.id}}, {{ad.id}} for Meta; ValueTrack {campaignid}, {adgroupid}, {creative} for Google; __CAMPAIGN_ID__ etc. for TikTok) so IDs join to API spend data.
  - Store both first-touch and last-touch.

### Gaps
- TikTok's specific use of `ttclid` in Events API matching (as a `callback` parameter) was not confirmed from TikTok primary docs in this pass.
- Mercado Pago-specific integration details (subscription webhooks, preapproval status) were not researched here.
- GA4's role was not researched in depth. GA4 adds little for a server-tracked funnel beyond site analytics and Google Ads audience sharing.

## 3. Health-data limits on tracking (Meta 2025 changes) and Mexican privacy law

### Takeaway
Since January 2025, Meta classifies some health and wellness advertisers' data sources into restriction tiers:
- (1) core setup restriction: URL paths and custom parameters beyond the domain stripped
- (2) mid/lower-funnel standard events (e.g., Purchase) blocked for optimization
- (3) full restriction

Since **2 September 2025**, custom audiences and custom conversions carrying health-condition attributes are blocked. Before launch, EleviaMD must check its pixel's category in Events Manager. Design events with neutral names and no health details. Plan for MER / blended CAC and incrementality as the fallback if lower-funnel signals are restricted. Regional scope is not clearly documented. Sources say "some or all regions."

### Cited Findings
- Restrictions announced for January 2025, with three tiers:
  - (1) Core Setup: parameters and URL details beyond the domain limited, standard parameters still sendable
  - (2) Mid/lower-funnel event restrictions: optimizing for Add to Cart/Purchase limited, shift to upper-funnel goals
  - (3) Full restrictions: few advertisers expected
  - Check status in Events Manager > Data Sources > Settings > Manage Data Source Categories
  - [Angler AI](https://getangler.ai/blog/what-metas-2025-data-restrictions-mean-for-health-and-wellness-brands)
- Core Setup is the most common level for general health and wellness businesses. It limits URL/custom parameter sharing, advanced matching and some reporting. Custom events are still allowed. Appeals are possible but slow — [PixelFlow docs](https://docs.pixelflow.so/troubleshooting/what-are-meta-s-health-and-wellness-restrictions-and-how-do-they-affect-tracking-ce3t3); [Search Engine Land](https://searchengineland.com/meta-ads-restrictions-health-wellness-campaigns-453094)
- The middle tier typically hits businesses selling health supplements, weight-loss products or wellness services. Restrictions may vary by country/region or be global, depending on local regulation — [Proxima](https://www.proxima.ai/article/what-metas-2025-data-restrictions-mean-for-health-and-wellness-brands)
- Haus (Nov 25, 2024) reported the changes before confirmation and said restrictions may apply in "some or all regions." It recommended geo experiments and MMM as conversion visibility declines — [Haus](https://www.haus.io/blog/meta-announces-new-health-wellness-conversion-restrictions)
- From **September 2, 2025**, custom audiences and custom conversions with "non-permitted" attributes that signal health conditions (e.g., "arthritis", "diabetes") or financial status are blocked:
  - They can't be used in new campaigns.
  - Existing flagged audiences stop adding users and flagged custom conversions stop receiving data.
  - Meta notified advertisers from the week of July 15, 2025.
  - [LiveRamp notice](https://docs.liveramp.com/connect/en/announcement--upcoming-meta-restrictions-on-certain-custom-audiences-and-custom-conversions--7-17-25-.html)
- Workarounds seen in vendor writing: neutral/coded custom event names for lower-funnel conversions, optimizing on upper-funnel events, and CRM-based conversion off-platform — [PixelFlow](https://docs.pixelflow.so/troubleshooting/what-are-meta-s-health-and-wellness-restrictions-and-how-do-they-affect-tracking-ce3t3); [Angler AI](https://getangler.ai/blog/what-metas-2025-data-restrictions-mean-for-health-and-wellness-brands). Caveat: coded names are a vendor suggestion. Deliberately obscuring health events to evade policy may itself breach Meta's terms. Treat this as a compliance question, not a tactic.
- **Mexico, LFPDPPP:**
  - The new LFPDPPP was published in the DOF on 20 March 2025 and took effect the next day, abrogating the 2010 law — [Basham](https://basham.com.mx/en/nueva-ley-federal-de-proteccion-de-datos-personales-en-posesion-de-los-particulares-publicada-en-el-diario-oficial-de-la-federacion/); [Ley vigente, Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf)
  - INAI was extinguished and private-sector oversight moved to the Secretaría Anticorrupción y Buen Gobierno — [KPMG México](https://kpmg.com/mx/es/tendencias/2025/04/flash-nueva-ley-federal-de-proteccion-de-datos-personales-en-posesion-de-los-particulares.html)
  - Art. 7: consent may be express or tacit — [LFPDPPP text](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf)
  - One guide states sensitive data (health) require express written consent, and fines up to 320,000 UMA can double for sensitive data (not verified against the article text) — [Usercentrics](https://usercentrics.com/es/knowledge-hub/lfpdppp-mexico/)

### Inferences
- **Never send to ad platforms:**
  - evaluation answers, symptoms, conditions, medications, lab values, BMI/weight
  - plan names that reveal a condition
  - URL paths like `/evaluacion/obesidad`
  - free-text fields
- Send only generic events (`Lead`, `CompleteRegistration`, `Schedule`, `Subscribe`/`Purchase`) with value, currency, hashed contact keys and internal IDs.
- Keep landing URLs condition-neutral. Meta strips paths in Core Setup anyway, and neutral URLs avoid leaking condition data via `event_source_url`.
- Collect explicit marketing/ad-measurement consent at the evaluation form, separate from clinical consent. Store consent flags per lead. Only send hashed PII to platforms when consent = granted, and pass Google consent columns. Update the aviso de privacidad to name ad-platform transfers.
- Run a pre-launch check of the Meta data source category. If EleviaMD lands in the tier that blocks lower-funnel events, platform ROAS becomes unreliable and the dashboard must lean on internal blended CAC/MER plus incrementality tests.
- The module should include a "data guardrail" in the outbox worker: an allowlist of fields per platform, so health fields can never be serialized into a payload.

### Gaps
- Meta's own Business Help Center page on health & wellness data source categories was not retrieved. Whether the restrictions apply to Mexico-based advertisers or audiences is unconfirmed.
- Whether a telehealth membership with a free medical evaluation would be classified as "health & wellness" by Meta's automated categorization is not documented publicly.
- Google's and TikTok's equivalent health-data policies (Google personalized advertising "health" sensitive category, TikTok restricted industries) were not researched in this pass.
- The exact LFPDPPP article on sensitive-data consent needs legal verification.

## 4. Attribution approaches

### Takeaway
No single attribution method is reliable for a small health advertiser. Triangulate:
- (a) platform-reported conversions with explicit windows. Meta removed 7-day and 28-day view windows from the API on **12 January 2026**.
- (b) internal last-touch/first-touch attribution from stored UTMs and click IDs
- (c) self-reported "¿Cómo nos conociste?"
- (d) blended MER/CAC as the top-line truth
- (e) periodic incrementality tests (Meta Conversion Lift, geo holdouts in Mexican states/cities)

Full MMM (Meridian/Robyn) only becomes worthwhile with roughly 1–2+ years of weekly data and meaningful multi-channel spend.

### Cited Findings
- From **January 12, 2026**, the Meta Ads Insights API no longer returns 7-day view and 28-day view windows (and combined windows like 28d click + 28d view) for actions, conversions and results. Still available: 1-day click, 7-day click, 28-day click, 1-day engaged view, 1-day view. Unique-count and hourly breakdowns are capped at 13 months of history and frequency breakdowns at 6 months — [Meta for Developers blog, Oct 16 2025](https://developers.facebook.com/blog/post/2025/10/16/ads-insights-api-metric-availability-updates/); [Supermetrics](https://docs.supermetrics.com/docs/facebook-ads-new-historical-limitations-attribution-window-and-metric-removals-january-12-2026.md)
- Reported impact: advertisers who relied on 7-day view saw reported conversions drop 15–30% overnight (unverified secondary claim). One source says that from March 2026 click-through attribution counts only link clicks (unverified) — [Dataslayer](https://dataslayer.ai/blog/meta-ads-attribution-window-removed-january-2026)
- **Self-reported attribution:**
  - It captures discovery where software has weak visibility: word of mouth, podcasts, private communities, WhatsApp. Answers come from memory, so they don't prove causality — [Usermaven](https://usermaven.com/blog/self-reported-attribution)
  - Single-select questions flatten journeys. Layer unaided recall → aided → multi-select — [Usercall](https://www.usercall.co/post/how-did-you-hear-about-us-survey); [RevenueCat](https://www.revenuecat.com/blog/growth/how-did-you-hear-about-us-surveys.md)
  - Triangulate platform data + analytics + post-purchase survey, validated with holdout/incrementality tests — [admetrics](https://www.admetrics.io/post/marketing-attribution-statistics-dtc-ecommerce-64754)
- **Incrementality:**
  - Meta Conversion Lift is randomized and free but mainly useful within Meta. Geo-lift needs an upfront power analysis, a commercially relevant minimum detectable effect and enough comparable regions — [blckalpaca](https://blckalpaca.at/en/knowledge-base/social-media/paid-social-performance-marketing/conversion-lift-meta-tiktok-platform-lift-tests); [Andava GeoLift guide](https://andava.com/learn/geolift-framework-incrementality-testing-guide)
  - If weekly noise exceeds the expected incremental effect, a geo test cannot detect it, so small budgets may be too noisy — [Andava](https://andava.com/learn/geolift-framework-incrementality-testing-guide)
  - No official Meta minimum budget for lift studies was found.
- **MMM (Meridian):**
  - Meridian is freely available to all marketers (open source) — [B&T](https://www.bandt.com.au/googles-open-source-meridian-mmm-now-open-to-all-as-sector-continues-to-heat-up/)
  - Forrester: DIY MMM requires strong in-house data engineering/data science and historical geo-level marketing and sales data. Meridian's extra value grows with heavy Google/YouTube spend — [Forrester](https://www.forrester.com/blogs/is-googles-meridian-the-right-open-source-mmm-solution-for-you)
  - An agency (fifty-five) estimates €40–50k setup cost and ties ROI to advertisers spending €1M–€5M/year (agency estimate) — [fifty-five](https://fr.fifty-five.com/tea-house/everything-you-need-to-know-about-meridian)

### Inferences
- **Proposed attribution stack for EleviaMD:**
  1. Internal **multi-touch-lite**: store first-touch and last-touch UTMs/click IDs per lead. Default dashboard model = last non-direct paid touch, with a first-touch toggle.
  2. Platform-reported results pulled with a **fixed, documented window**: Meta 7-day click / 1-day view, and Google data-driven attribution in the Google Ads UI. Show them as "platform-claimed", next to internally matched conversions.
  3. A required "¿Cómo nos conociste?" field on the evaluation form or at account creation. Options: Facebook/Instagram, Google, TikTok, YouTube, recomendación de amigo/familiar, médico, WhatsApp, influencer, otro (texto). Compare its channel mix vs click-ID attribution monthly.
  4. **Blended view**: total paid subscribers ÷ total spend, and MER, as the CEO's headline.
  5. Quarterly incrementality: a Meta Conversion Lift if eligible, or a simple geo holdout (pause a channel in matched Mexican states for 3–4 weeks) once spend is large enough to power it.
  6. MMM: postpone until ~18–24 months of weekly spend/outcome data across ≥3 channels exist. Then Meridian or Robyn can be run in-house as a quarterly exercise, not a dashboard feature.
- Store every conversion fact with its attribution source (`internal_last_touch`, `platform_meta_7dc1dv`, `self_reported`, etc.) so the dashboard can show the gap between platform-claimed and internally matched results. This "over-claim ratio" is itself a useful KPI.

### Gaps
- Meta's "incremental attribution" setting (introduced 2025) was not researched in detail.
- Robyn's maintenance status as of 2026 was not verified.
- Google Ads data-driven attribution minimum data requirements in 2026 were not checked.
- No Mexico-specific guidance on geo-holdout design (state-level noise) was found.

## 5. Reporting and dashboards: views, cadence, alerts, AI insights, API ingestion

### Takeaway
The CEO/CMO dashboard should open on a **blended, internally sourced** view: spend, new paid subscribers, blended CAC, MER, cash collected and MRR by plan, LTV:CAC and payback. Then drill into the funnel (step conversion and cost per step), channel/campaign/creative tables (platform-claimed vs internal), cohort retention/renewals, and data-quality health (event match, dedup, upload errors). Cadence:
- daily spend/pacing and anomaly alerts
- weekly funnel and CAC review
- monthly cohort and LTV and channel-mix review
- quarterly incrementality/MMM

Ingest spend and delivery daily from the Meta Ads Insights API, the Google Ads API (reporting is still supported, unlike uploads) and the TikTok Reporting API into Postgres tables keyed by date × platform × campaign/adset/ad IDs.

### Cited Findings
- Google recommends checking the Uploads page and Diagnostics tab weekly. Save error files promptly because download links expire 30–60 days after upload — [Relevant Audience](https://www.relevantaudience.com/google-ads-en/google-ads-offline-conversion-import-guide/)
- Allow 24–48h for imported conversions to appear in Google reports. Conversions within one day of the click may not record yet, so add an extra day of overlap to each import — [Relevant Audience](https://www.relevantaudience.com/google-ads-en/google-ads-offline-conversion-import-guide/)
- Meta API history limits since Jan 2026 (13 months for unique/hourly breakdowns, 6 months for frequency) mean data must be persisted locally to keep long-term history — [Meta for Developers blog](https://developers.facebook.com/blog/post/2025/10/16/ads-insights-api-metric-availability-updates/)
- Recommended practice is to triangulate platform signals with blended MER, cohort CAC and clean tracking before shifting budget — [admetrics](https://www.admetrics.io/post/marketing-attribution-statistics-dtc-ecommerce-64754)

### Inferences
- **Proposed views:**
  1. **Resumen ejecutivo** (CEO): MTD/WTD spend vs budget, new paid subscribers by plan, blended CAC, MER and new-customer MER, cash collected, active subscribers, MRR, LTV:CAC, payback, with comparisons to the prior period and targets.
  2. **Embudo**: impressions → clicks → evaluations → accounts → consultations (booked/attended) → paid, with conversion % and cost per step. Filter by channel, campaign, plan and date. Show median time between steps.
  3. **Canales y campañas** (CMO): table per platform/campaign/ad set/ad with spend, CPM, CTR, CPC, CPL, cost per consultation, internal CAC, platform-claimed conversions and ROAS, and the over-claim ratio. Add a creative leaderboard.
  4. **Cohortes y retención**: acquisition-month × plan retention/renewal heatmap, cumulative revenue per cohort vs CAC (payback curve), freemium→paid upgrade curve.
  5. **Atribución**: internal last-touch vs first-touch vs self-reported vs platform mix side by side.
  6. **Salud de datos**: % of leads with click ID/UTM, CAPI/Events API send success, Meta Event Match Quality, Google upload diagnostics, dedup rate, consent-granted %.
- **Alerts** (daily job):
  - spend pacing >±20% vs plan
  - CPL or cost per consultation >X% above its 7-day median
  - zero leads from an active campaign in N hours
  - CAPI/Data Manager upload failures
  - a sudden drop in click-ID capture rate (tracking break)
  - Mercado Pago payment failure spike
  - Use simple z-score or percentage-vs-trailing-median rules before anything sophisticated.
- **AI-written insights**: a weekly LLM summary generated from the aggregated tables, never raw patient data. Cover what changed, likely drivers, and suggested actions. Every number should be traceable to the underlying query, so the summary is grounded. Keep PHI out of LLM prompts.
- **Postgres schema sketch:**
  - `ad_spend_daily(date, platform, account_id, campaign_id, adset_id, ad_id, names, spend_mxn, impressions, clicks, platform_conversions jsonb, attribution_setting)`
  - `marketing_touchpoints` / lead attribution columns
  - `marketing_events_outbox(event_id, user_id, stage, value, platform, status, response, sent_at)`
  - `subscriptions` mirrored from Mercado Pago
  - Materialized views for daily funnel and cohort metrics.
  - Re-pull the trailing 7–28 days daily, because platforms restate conversions.
- Normalize currency to MXN and use timezone America/Mexico_City consistently, across ad accounts and DB.

### Gaps
- TikTok Reporting API and Meta Insights API rate limits / current versions in 2026 were not checked.
- No sources were found on CEO dashboard designs specific to telehealth. The view list above is synthesized from general DTC/subscription practice.
- ChartMogul/Baremetrics dashboard conventions were not fetched directly.
