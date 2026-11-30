# Paid campaign strategy for EleviaMD (DTC telehealth subscriptions, Mexico), status October 2026

Research date: 2026-10-26. Scope: campaign structure, funnel, segmentation, budget/testing, and a "campaign from a brief" template. Ad policy and regulation are covered elsewhere and only noted where they change structure.

Source-quality warning that applies throughout: most 2026 practitioner guidance (ad-set counts, creative volume, scaling percentages) comes from agency and tool-vendor blogs, not official Meta/Google/TikTok documentation. The one official primary source fetched in full is Google's Performance Max lead gen help page. Treat vendor numbers as rules of thumb.

## 1. Recommended campaign structures per platform (2026)

### Takeaway
All three platforms have converged on "consolidated + automated + creative-led" structures: few campaigns, 1–3 broad ad sets, many *conceptually distinct* creatives. Meta (Advantage+ / Andromeda), Google (PMax + separate brand Search) and TikTok (Smart+ + Spark Ads) all reward clean conversion signals more than manual targeting.

### Cited Findings

**Meta**
- Practitioner guidance: 1–3 ad sets per campaign with broad targeting, because fragmenting budget starves each ad set of data — [Segwise, 2026 Meta Ads guide](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- Use ABO for controlled creative tests so each variant gets fair spend, then move winners into CBO (Advantage campaign budget) to scale; Meta has defaulted new campaigns to CBO since 2024 — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- Since February 2026, new Sales, Leads and App Promotion campaigns launch with Advantage+ creative enhancements pre-selected; since March 2026, Meta requires disclosure of AI-generated/AI-modified creative — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide) (vendor claim, verify in Meta Business Help Center)
- Many practitioners cap existing-customer budget at 10–20% in growth campaigns — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- Andromeda, Meta's AI ad-retrieval engine, began rolling out in July 2025 and works best when advertisers supply distinct creative concepts rather than minor variations of one idea — [Dentsu](https://www.dentsu.com/ae/en/our-latest-thinking/meta-andromeda-strategy)
- A headline swap on the same image does not count as a new creative to Andromeda; diversity of angle matters more than volume — [Jon Loomer](https://www.jonloomer.com/meta-andromeda/); [Atria](https://www.tryatria.com/blog/meta-andromeda)
- Advantage+ Sales/Leads campaigns are described as the default starting point rather than manual campaigns, with one campaign per objective — [Blckalpaca](https://blckalpaca.at/en/knowledge-base/social-media/paid-social-performance-marketing/meta-andromeda-gem-advantage-plus); [Kontra](https://kontra.agency/advertising-strategies-understanding-meta-andromeda/)
- Recommended creative volume: 10+ varied creatives in Advantage+ and no edits during learning — [1ClickReport](https://www.1clickreport.com/blog/advantage-plus-shopping-best-practices-2026). With only three ads, the system has little to choose from — [Marpipe](https://www.marpipe.com/blog/advantage-plus-shopping-campaigns)
- Two-campaign core: an Advantage+ Sales campaign for scale plus a creative-testing campaign, about 70/30 budget split, 5+ new variants per week — [Embryo](https://embryo.com/?p=109596). Segwise says 3–5 new variants weekly — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide) (the two sources differ on cadence)
- Creative format: 9:16 vertical video first, hook in the first 1–3 seconds, Reels ads 6–15 seconds — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- Ad sequencing cannot run inside Advantage+. It needs a manual setup with Advantage campaign budget off and works only with Awareness/Engagement objectives — [Ignite Social Media](https://www.ignitesocialmedia.com/?p=59106) (single-agency claim)
- **Conversion leads / CRM optimization:** Send CRM stages (e.g., lead → qualified → appointment → paid) back through the Conversions API. Meta's threshold cited by Make: at least 50 leads per week, with the optimization stage reached by 10–30% of leads within 28 days — [Make](https://www.make.com/en/blog/meta-make-conversions-api-for-crm); [Zapier](https://www.zapier.com/blog/meta-guide-to-better-lead-quality/)
- Meta discontinued the Offline Conversions API in May 2025; offline/CRM events now go through the standard Conversions API, which needs its own setup separate from web CAPI. Lead ID is the most reliable key — [Make](https://www.make.com/en/blog/meta-make-conversions-api-for-crm)
- A Meta-presented 2024 HubSpot event reported that CRM integration with the "conversion leads" goal gave an average 15% lower cost per quality lead and a 44% higher lead-to-quality-lead rate versus the plain leads goal — [HubSpot event / Make summary](https://www.make.com/en/blog/meta-make-conversions-api-for-crm) (Meta-sourced, not independently verified)
- Telehealth case: Season Health's signup-to-scheduled rate rose from 8% to over 70% within two weeks after Meta's optimization event was moved to a better-qualified signal — [Flighted case study](https://www.flighted.co/case-studies/scaling-meta-spend-while-cutting-cac-for-season-health) (agency case study)
- For telehealth, pixel setups can leak health data, so server-side Conversions API is presented as the compliant path — [Bask Health](https://bask.health/blog/ad-creative-testing); [inBeat](https://inbeat.agency/blog/glp-1-marketing-strategy)

**Google**
- Official PMax lead gen guidance: use lead-specific conversion goals ("Submit lead form", "Book appointment", "Qualified lead"), which unlock protections against invalid leads, and optimize toward deeper-funnel conversions where possible — [Google Ads Help, PMax best practices for lead gen](https://support.google.com/google-ads/answer/13775965?hl=en)
- Bidding: "Maximize conversions" for volume (tCPA set near the maximum acceptable CPL; add tCPA after data accrues). For lead value, use "Maximize conversion value" or tROAS on the goal closest to a closed deal, with at least 15 conversions in the last 30 days. Don't mix funnel stages in one tCPA strategy — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- Let a campaign run 1–2 weeks (up to 6 weeks for complex or low-volume setups) before major changes — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- Assets: a wide range of headlines, descriptions, images and own videos. "Excellent" Ad Strength averages 6% more conversions. Use lead form assets with qualifying questions, reCAPTCHA and server-side validation — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- Brand exclusions are available in PMax. Use location option "Presence: people in or regularly in your included locations", account-level placement exclusions and negative keywords, and turn off Final URL expansion if it lands on irrelevant pages — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- Practitioners pair PMax (with brand exclusions) with a tight branded Search campaign so PMax doesn't cannibalize brand and inflate ROAS. They flag a problem if more than 30% of PMax conversions come from brand terms — [Top Growth Marketing](https://topgrowthmarketing.com/performance-max-campaigns/); [Search Engine Land](https://searchengineland.com/top-performance-max-optimization-tips-461913)
- Use Customer Match/existing customers as exclusions to push PMax to new prospects — [Embryo](https://embryo.com/blog/common-performance-max-issues-how-to-fix/)
- Low-quality PMax leads: aggressive negatives and placement exclusions, honeypot/reCAPTCHA, and blocking disposable email domains — [Search Engine Land](https://searchengineland.com/how-to-reduce-low-quality-leads-from-performance-max-campaigns-468687)
- Search Partner placement reporting for PMax arrived in February 2026 — [Top Growth Marketing](https://topgrowthmarketing.com/performance-max-campaigns/) (vendor report)

**TikTok**
- Smart+ is TikTok's automated campaign type. The advertiser supplies creative, budget and conversion goal, and the system handles targeting, bidding and creative rotation. Automation can be switched on or off per module (targeting, creative, budget) — [Balistro, June 2026](https://www.balistro.com/blog/tiktok-ads-in-2026); [Everything PR](https://everything-pr.com/the-tiktok-ads-manager-stack-2026-spark-smart-symphony-search-ads)
- Smart+ tends to beat manual campaigns for e-commerce goals with clear conversion signals but is less predictable for lead gen and awareness — [Balistro](https://www.balistro.com/blog/tiktok-ads-in-2026)
- Smart+ needs a large creative pool and no major edits in the first days. One vendor cites about 50+ conversions/week (rule of thumb) — [Megadigital](https://megadigital.ai/en/blog/tiktok-smart-campaign/)
- Spark Ads boost existing organic posts from the brand or licensed creators, and engagement accrues to the original post. TikTok's own Ads Manager recommendations push Spark Ads to "unlock organic traffic" and improve model learning — [TikTok Ads Manager help](https://ads.tiktok.com/help/article/account-optimization-recommendations); [inBeat](https://inbeat.agency/blog/tiktok-spark-ads)
- Workflow: test organic posts first and scale winners as Spark Ads. Judge TikTok on incremental LTV and early signals such as engaged visits, not last-click ROAS, since lower-funnel results lag search — [Fospha](https://academy.fospha.com/tiktok-best-practices); [Balistro](https://www.balistro.com/blog/tiktok-ads-in-2026)

### Inferences
- **Meta (main lead engine):** (a) Prospecting: one Advantage+ Leads or Sales campaign (CBO), 1–2 broad ad sets for Mexico, optimized for "conversion leads" (qualified evaluation) or a paid-plan event via CAPI. (b) Creative testing: one ABO campaign with 3–5 new concepts per week. (c) Retargeting: a small budget (≤10–20%) on site visitors, lead-form openers and freemium users not yet paid. Segment by *creative angle* (weight/GLP-1, diabetes, beauty/wellness, integral health), not by interest ad sets.
- **Google:** (a) Brand Search (exact/phrase "EleviaMD"), cheap and defensive. (b) Non-brand Search split by intent cluster: weight loss / "clínica para bajar de peso", "control de diabetes en línea", "médico longevidad", wellness/beauty. (c) PMax with brand exclusions, Customer Match exclusions and lead-specific goals, once ~15+ qualified conversions/30 days exist. (d) Demand Gen/YouTube later, for creative reach and retargeting. Demand Gen specifics weren't verified, see Gaps.
- **TikTok:** Start with Spark Ads of creator/doctor content plus Smart+ on a lead/conversion goal. Treat it as upper/mid-funnel feeding Meta retargeting and Google brand search, at least until it hits volume.
- Because the $3,000 and $4,500 plans need high consideration, optimizing directly to "paid subscription" will rarely reach 50 events/week at launch. Optimize to the deepest event that hits volume (qualified evaluation booked/completed) and step deeper as volume grows.

### Gaps
- No official Meta document confirming 1–3 ad sets, 50 events/week or creative counts for 2026 was retrieved; all numbers are secondary.
- No 2026 official Google guidance on Demand Gen structure or brand exclusions specific to Demand Gen was found.
- No official TikTok 2026 best-practice doc for Smart+ lead gen was found.

## 2. Funnel design for telehealth / GLP-1-style subscriptions

### Takeaway
Leading DTC telehealth brands use quiz-first intake → clinician review → subscription, and send deep-funnel CRM events back to the ad platforms. Because subscription value depends on retention, optimization and reporting should look past the first purchase.

### Cited Findings
- Hims & Hers sends every visitor through a multi-question health quiz before connecting with a licensed provider — [Creatify](https://creatify.ai/blog/0-to-1.5-billion-in-one-year.-how-did-hims-hers-actually-pull-this-off); [Bask Health](https://bask.health/blog/hims-and-hers-telehealth)
- Hims marketing intensity: about 48% of revenue on marketing; secondary sources cite about $929 CAC in 2024 and paid marketing expense of $678.8M in 2024 vs $446.4M in 2023 — [Triple Whale](https://www.triplewhale.com/blog/hims-marketing.md); [Kroker Equity Research](https://krokerequityresearch.substack.com/p/91-hims-and-hers-a-reality-check) (not verified against the 10-K)
- Telehealth CAC rose after iOS 14.5 ATT, and multiple brands now bid on the same intent-driven clicks ("ad-driven commoditization") — [Sacra](https://sacra.com/chat/h/7f510169-50ee-4dfe-996e-5c0bf849356c/); [Sacra](https://sacra.com/chat/h/31558075-2037-41f3-8df5-6db4ce071465/)
- Ro and Hims reduce paid-social dependence through retail (Walmart/Walgreens) — [Sacra](https://sacra.com/chat/h/31558075-2037-41f3-8df5-6db4ce071465/)
- Quiz-to-subscription funnels have long conversion paths, so first-purchase ROAS undervalues campaigns — [Bask Health](https://bask.health/blog/ad-creative-testing)
- Creative testing for telehealth should weigh approval-adjusted performance (patients clinically approved/converted) over CTR or raw lead volume. Urgency-heavy creative can yield early conversions but weaker retention — [Bask Health](https://bask.health/blog/ad-creative-testing)
- Case: a telehealth creative test started with 8 unique concepts, then scaled winners into broader structures — [Flighted](https://www.flighted.co/case-studies/boosting-roas-89-for-telehealth-co-in-one-month)
- Clivi (Mexico): subscription digital clinic for diabetes/cardiometabolic disease, with WhatsApp-based care plus an AI assistant, telemonitoring and a multidisciplinary team. It reports 71% 12-month retention — [Expansión, Feb 2026](https://expansion.mx/tecnologia/2026/02/12/salud-tecnologia-diabetes-reducen-costo); a $10M seed in 2023 — [Expansión 2023](https://expansion.mx/emprendedores/2023/06/20/clivi-clinica-digital-diabetes-10-mdd-capital-semilla); and growth of about 2K patients month over month (investor summary, unverified) — [Descubre.vc](https://www.descubre.vc/e/Clivi)
- WhatsApp pricing: per-template-message pricing since July 1, 2025. Clicks from Click-to-WhatsApp ads open a free entry-point window, reportedly extended from 72 hours to 7 days on September 21, 2026. Service messages in the 24h window are reportedly billed per message from October 1, 2026 — [Wati help center](https://support.wati.io/es/articles/11660815-como-optimizar-sus-costos-de-mensajeria-con-el-nuevo-modelo-de-precios-basado-en-mensajes-message-based-pricing) (third-party; verify with Meta)
- CTWA ad copy and creative drive both message volume and cost per conversation — [B2Chat guide](https://www.b2chat.io/wp-content/uploads/2024/10/guia-anuncios-de-clic-a-whatsapp.pdf)
- GLP-1 creative constraints: no cure claims or before/after imagery. In April 2026 the FDA clarified its compounding policy and sent warning letters to telehealth firms over compounded GLP-1 marketing (US context) — [inBeat](https://inbeat.agency/blog/glp-1-marketing-strategy)

### Inferences
- Proposed EleviaMD funnel and events to instrument (each becomes a CAPI/offline conversion):
  1. Ad → landing page or quiz by goal (weight / diabetes / beauty-wellness / integral health) → **Lead** (free-evaluation form or freemium sign-up).
  2. → **Qualified lead** (passes medical/eligibility questions; valid phone/WhatsApp).
  3. → **Evaluation booked** → **Evaluation completed**.
  4. → **Paid subscription** (sent with value: $590 / $3,000 / $4,500 monthly, or the discounted 6- or 12-month total). These are the value-based bidding signals for Google tROAS and Meta value optimization.
  5. → Retention milestones (month 2, month 3) as LTV signals.
- Two entry doors with different creative and CTAs:
  - **Freemium** (low friction, cheap CPL). Best for Wellness & beauty and for building retargeting/WhatsApp lists. Upgrade path runs through lifecycle messaging.
  - **Free medical evaluation** (higher-intent, higher CPL). Best for the $3,000 and $4,500 plans.
- Use Click-to-WhatsApp ads as a third lead path where speed-to-lead matters. WhatsApp is the dominant channel in Mexico, and Clivi's WhatsApp-native model is the local precedent.
- Lifecycle sequence (WhatsApp + email):
  - Instant confirmation, then a booking reminder.
  - Post-evaluation plan recommendation, with a 6- or 12-month discount as the close.
  - Freemium nurture: value content, upgrade offers at week 1, 2 and 4.
  - Paid-plan onboarding.
  - Win-back for no-shows.
- Retargeting pools: quiz starters who didn't finish, leads who didn't book, evaluated-not-paid, freemium-not-upgraded, and lapsed subscribers. Each needs its own message (social proof, physician authority, financing via the 6/12-month discount, objection handling).

### Gaps
- No credible public benchmark for quiz-to-paid or lead-to-paid conversion rates in GLP-1 telehealth was found.
- No public data on Clivi's (or other Mexican competitors') paid-media mix, campaign structure or CAC was found. Mochi, Found, Calibrate and Noom acquisition specifics were not found in this pass.
- No 2025 CAC for Hims or Ro from primary filings was retrieved.

## 3. Segmentation (goal, demographics, life stage, income, geography in Mexico)

### Takeaway
Under 2026 automation, segmentation is expressed mainly through **creative, landing page and offer** per goal, plus geography and a few exclusions, not through narrow interest ad sets. Income/luxury positioning is done through creative and, on Google/YouTube, household-income signals, which Google lists Mexico as supporting.

### Cited Findings
- Broad targeting with creative variety doing the differentiation is the 2026 default on Meta — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide); [Dentsu](https://www.dentsu.com/ae/en/our-latest-thinking/meta-andromeda-strategy)
- Google household income targeting is listed as available in Mexico for Google Ad Manager and YouTube inventory, in brackets (top 10%, 11–20%, … lower 50%, unknown) relative to the country's population. It cannot be combined with location lists in DV360 — [Google DV360 Help](https://support.google.com/displayvideo/answer/6071542); [Storegrowers](https://www.storegrowers.com/google-ads-demographics/) (DV360 page, so confirm in the Google Ads UI)
- Google lead-gen location setting "Presence: people in or regularly in your included locations" avoids out-of-area leads — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- A Statista-based profile of Mexican consumers with diabetes, including their ad touchpoints, is available as a segmentation reference — [Merca2.0](https://www.merca20.com/?p=12480063)

### Inferences
- **Segment axis 1, goal → plan mapping (primary):**
  - Weight & diabetes control ($3,000): weight loss/GLP-1 eligibility, prediabetes/diabetes control.
  - Wellness & beauty ($590): skin, hair, energy, aesthetics.
  - Integral health ($4,500): longevity, executive check-up, hormones, comprehensive care.
  - Freemium: wellness-curious, top of funnel.
  - Each goal gets its own creative set, landing page/quiz and conversion value.
- **Axis 2, geography:** Start with high-income metro areas (CDMX + metro area, Monterrey/San Pedro Garza García, Guadalajara/Zapopan, Querétaro, Puebla, Mérida), either as one Meta ad set with all of them or national with geo-localized creative. Split geos into separate campaigns only if budget supports about 50 events/week per split, or for reporting/localized offers. On Google, use radius/postal-code targeting around premium zones (e.g., Polanco, Santa Fe, Lomas, San Pedro), with location bid adjustments rather than separate campaigns.
- **Axis 3, demographics/life stage:** Mostly let the algorithm decide. Use age only as a hard floor (18+ for health, plus any policy floors, covered elsewhere). Express life stage (postpartum, perimenopause, executive 40+, pre-wedding) through creative angles.
- **Localized messaging:** Regional references (city names, local doctors, "Monterrey" in the hook), Mexican Spanish, prices in MXN, monthly-equivalent price for the 12-month plan.
- **Luxury positioning:** Premium production with physician-on-camera, concierge/WhatsApp access and exclusivity cues. Don't use cheap-discount urgency; it attracts low-retention users, per the Bask point above.

### Gaps
- No source on how Meta's detailed-targeting restrictions for health topics currently apply in Mexico (overlaps the policy researcher).
- No Mexico-specific data on regional CPM/CPL differences (CDMX vs Monterrey vs Guadalajara).

## 4. Budgeting, learning phase, testing, scaling, kill rules and benchmarks

### Takeaway
Budget each optimized ad set so it can reach about 50 optimization events per week (weekly budget ≈ 50 × target CPA). Scale in steps of about 20% or less. Keep roughly 70/30 scale/test. Mexico CPMs are a fraction of US levels ($2–5 USD Meta, $2–6 TikTok, vendor estimates), but no reliable Mexico health CPL benchmark exists, so use US health benchmarks as an upper bound and calibrate in the first 2–4 weeks.

### Cited Findings
- **Learning phase:** about 50 optimization events per ad set per rolling 7 days. Some ad sets exit at 20–30, but 50 is the reliable figure. Only the optimized event counts, and duplicating ad sets doubles the requirement — [Jetfuel, 2026](https://jetfuel.agency/what-is-the-meta-ads-learning-phase-how-to-exit-it-faster-in-2026/); [AdManage](https://admanage.ai/blog/facebook-ads-learning-phase-guide); [Aimerce](https://www.aimerce.ai/blogs/how-to-get-out-of-facebook-ads-learning-limited)
- **Budget formula:** weekly budget ≈ 50 × target cost per conversion (e.g., $40 CPA → about $2,000/week, about $286/day per ad set) — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide); [AdManage](https://admanage.ai/blog/facebook-ads-learning-phase-guide)
- **Scaling:** increasing an ad set budget by more than about 20% at once can reset learning. Scale only after exiting learning and hitting targets — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- **Fatigue signals:** rising CPMr (cost per 1,000 unique reached) and falling hook rate (3-second views). Example alert: ROAS down 20% over 7 days — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide)
- **Google:** wait 1–2 weeks (up to 6) before major changes. Value bidding needs at least 15 conversions/30 days on the chosen goal — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- **Meta CRM optimization threshold:** at least 50 leads/week, with 10–30% reaching the optimized stage within 28 days — [Make](https://www.make.com/en/blog/meta-make-conversions-api-for-crm)
- **Benchmarks (US, Meta lead campaigns, LocaliQ/WordStream 2025, 726 Health & Fitness campaigns, Apr 2024–Jun 2025):** Health & Fitness CPL $52.98, CPC $2.64, CTR 1.72%, CVR 5.63%. All-industry leads CPL $27.66 (up about 21% YoY). Physicians & Surgeons CPL $47.47, CPC $2.23 — [LocaliQ](https://localiq.com/blog/facebook-advertising-benchmarks/); [WordStream 2025](https://www.wordstream.com/blog/facebook-ads-benchmarks-2025); [Influee (ES)](https://influee.co/es/blog/how-much-do-facebook-ads-cost)
- **Meta CPM (Triple Whale 2025, e-commerce):** median $13.48; health $20.70; all categories up 8–38% in 2025 — [AdsUploader](https://adsuploader.com/es/blog/facebook-ads-cost)
- **Mexico CPM (vendor estimates, 2026):**
  - Facebook: $2.20–4.80, rising about 8% YoY — [Stackmatix](https://stackmatix.com/blog/facebook-ads-cpm-by-country-2026); or $2.00–3.50, with Instagram $3.00–5.00 — [Adligator](https://adligator.com/blog/meta-ads-cpm-by-country-benchmarks)
  - TikTok LatAm $2–10, Mexico at the low end ($2–6) — [Novoads](https://novoads.ai/es/blog/cuanto-cuesta-publicidad-en-tiktok)
  - Global TikTok average CPM $13.26 in 2025 (Triple Whale) — [Influee](https://influee.co/mx/blog/tiktok-ads-benchmarks)
- **Google Search (US, LocaliQ/WordStream 2025):** average CPC $5.26 (up from $4.66), CPL $70.11, conversion rate 7.52% — [Search Engine Land](https://searchengineland.com/google-ads-costs-keep-rising-but-conversion-rates-improved-in-2025-477927); another summary reports 8.18% CVR — [Shopifreaks](https://www.shopifreaks.com/google-ads-cpcs-rose-to-5-42-in-2025-with-87-of-industries-seeing-increases-but-conversion-rates-climbed-to-8-18-as-automation-improves/) (conflict on CVR). Health & wellness CPL range $26.77–67.36 per a 2026 roundup — [Webtonic](https://www.webtonic.io/blog/health-wellness-google-ads-statistics); med spa CPL $20–60, CPC $5–15 — [Webtonic](https://www.webtonic.io/blog/medical-spa-aesthetics-google-ads-statistics)

### Inferences
- **Worked example (assumptions, not benchmarks):**
  - At a Mexico CPM about 3–5× lower than the US, a qualified-evaluation CPL might land around MXN 150–600. That's illustrative only and must be validated.
  - At an assumed MXN 300 per qualified lead, one ad set at 50/week needs about MXN 15,000/week (about MXN 2,150/day).
  - So a launch budget of about MXN 60–100k/month on Meta supports one well-fed prospecting ad set plus a testing campaign.
  - If budget is lower, optimize to a shallower event (lead) and use CRM feedback later.
- **Starting allocation (inference):**
  - Meta 55–65% (prospecting + testing + retargeting).
  - Google 25–35% (brand Search first, non-brand intent Search, PMax once ~15+ conversions/30 days).
  - TikTok 10–15% (Spark Ads/creator tests), raised if CPL is competitive.
- **Testing framework:**
  - Weekly ABO test of 3–5 *distinct concepts* (angle × format × persona), e.g., physician authority, patient-journey UGC, the "luxury clinic" experience, price-anchoring (12-month plan), objection-busting.
  - Give each concept a spend cap of about 1–2× target CPL with a minimum of about 1,000–2,000 impressions before judging the hook. Judge on qualified-lead CPL and evaluation-booked rate, not CTR.
- **Kill rules (inference):**
  - Pause an ad at about 2× target CPL spend with 0 leads, or at 3-second hook rate below about 20–25%.
  - Pause an ad set if CPL is more than 50% above target after exiting learning for 7 days.
  - Refresh creative when CPMr rises and frequency exceeds about 3–4 in 7 days on prospecting.
- **Scaling rules:** ≤20% budget increase every 48–72h while CPA is within target. Graduate winners into the Advantage+/CBO scale campaign. Horizontal scale through new concepts, not duplicate ad sets.
- **North-star metric:** CAC per paid subscriber and 3-month LTV/CAC by plan, using the plan's value in conversion events. Report freemium separately (cost per free user, then upgrade rate).

### Gaps
- No reliable Mexico or LatAm health/wellness CPL, CPA or CTR benchmark from a primary source (Statista, Meta, Varos) was found. All Mexico numbers are vendor CPM estimates.
- No Google Ads Mexico health CPC benchmark was found.
- Kill-rule thresholds are not published by any authoritative source; the ones above are inferences/common practice.

## 5. "Campaign from a brief" template for AI prompt-driven creation

### Takeaway
The prompt should collect business inputs (goal/plan, geo, budget, target CPA, conversion events available, creative assets). It should then output, in a fixed schema, a platform-specific structure that follows the consolidation rules above. It also needs built-in checks: budget ≥ 50 × CPA per optimized ad set per week, brand vs non-brand separation, policy flags.

### Cited Findings
- Inputs AI-driven campaigns rely on: accurate conversion goals, lead-quality signals (lead scores, predicted LTV), a wide asset set, and realistic tCPA/tROAS — [Google Ads Help](https://support.google.com/google-ads/answer/13775965?hl=en)
- Meta structural constraints: 1–3 ad sets, broad targeting, 10+ distinct creatives, CBO for scale/ABO for test, ≤20% budget steps — [Segwise](https://segwise.ai/blog/how-to-manage-meta-ads-guide); [1ClickReport](https://www.1clickreport.com/blog/advantage-plus-shopping-best-practices-2026)
- TikTok: creative pool + Spark Ads + Smart+ with modular automation — [Balistro](https://www.balistro.com/blog/tiktok-ads-in-2026)

### Inferences (proposed template)
**Inputs (brief):**
1. Objective: leads (free evaluation) / freemium sign-ups / paid subscriptions / awareness.
2. Plan(s) promoted and conversion values (MXN; monthly vs 6- or 12-month).
3. Goal segment: weight, diabetes, beauty-wellness, integral.
4. Geography: national, or a city list with optional radius/postal codes.
5. Monthly budget per platform; target CPL/CPA; LTV assumption.
6. Conversion events available and volume (pixel/CAPI, CRM stages, WhatsApp).
7. Destination: landing page, quiz, Meta instant form, CTWA, or Google lead form asset.
8. Available assets: videos, images, physician/creator content, testimonials (anonymized).
9. Timing and offer (e.g., 12-month −25% promotion).
10. Restrictions: policy-sensitive claims, from the policy module.

**Processing rules the prompt must apply:**
- Compute the max number of optimized ad sets as weekly budget ÷ (50 × target CPA). If below 1, choose a shallower optimization event or consolidate geos and segments.
- Always create brand Search separately and exclude brand from PMax.
- Use creative angles to segment by goal; split campaigns only when the conversion value or landing page differs.
- Split budget 70/30 scale/test; ≤20% of Meta budget to retargeting/existing users.
- Flag claims or imagery needing policy review (before/after, drug names, guaranteed outcomes).

**Outputs:**
1. Campaign tree per platform: name, objective, budget type (CBO/ABO), bid strategy, optimization event, geo, audiences/exclusions, placements.
2. Naming convention, e.g., `EMD_{Platform}_{Funnel}_{Goal}_{Geo}_{Objective}_{YYYYMM}`.
3. Creative matrix: 5–10 concepts × formats (9:16 video, 1:1, 4:5), with hooks, primary text, headlines and CTA in Mexican Spanish, each tagged with angle and persona.
4. Google keyword clusters (brand, non-brand by goal), negatives, RSA headlines/descriptions, and PMax asset groups per goal.
5. Tracking plan: events, values, CAPI/offline import, UTMs.
6. Lifecycle hooks: WhatsApp/email sequence per entry door.
7. Test plan + KPIs + kill/scale rules + a 30/60/90-day sequence:
   - Days 0–30: Meta + brand/intent Search, optimizing to lead/qualified lead.
   - Days 30–60: add PMax and TikTok Spark, and switch Meta to conversion leads once ~50/week.
   - Days 60–90: value-based bidding on paid subscription, Demand Gen/YouTube retargeting, and city-level expansion.

### Gaps
- No published, authoritative "AI brief-to-campaign" template from Meta, Google or TikTok was found; the template above is synthesized from the platform guidance cited.
