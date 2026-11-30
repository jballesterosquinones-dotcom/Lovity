# AI generation of ad creatives (image, video, copy) at scale for EleviaMD — status as of Oct 2026

Context: Next.js + Supabase app, already on Gemini (Interactions API). Brand: burgundy #4b0d1a, gold #c8a165, ivory; Archivo + Instrument Serif. Verticals: weight control, diabetes, wellness/beauty with peptides (Mexico). Research date: 2026-10-26. 14 tool calls; the sources are a mix of official docs (Google) and secondary vendor blogs. Each finding says which kind its source is.

## 1. Best current image and video models/APIs for ad creatives (quality, text, cost, licensing, API)

### Takeaway
For a Gemini-based stack, the Nano Banana family is the obvious default and runs on the same Interactions API. Nano Banana 2.1 (`gemini-nano-banana-2.1`, about $0.034 per 1K image, $0.017 batch) handles bulk variants. Nano Banana Pro (`gemini-3-pro-image`, $0.134 per 1K/2K image) is for hero creatives and uses style references. For video, Veo 3.1 Fast/Lite ($0.08–0.12/s at 1080p) or the newer Gemini Omni Flash (~$0.10/s at 720p) cover short Reels/TikTok clips. OpenAI GPT Image 2/2.5 and Flux 2 are credible fallbacks. Midjourney still has no per-image API.

### Cited Findings
**Google image models (official Gemini API pricing page, read 2026-10-26):**
- Nano Banana 2.1 `gemini-nano-banana-2.1`: 1K $0.0336, 2K $0.0504, 4K $0.113 per image. Batch: 1K $0.0168, 2K $0.0252, 4K $0.0567. No free tier. — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Nano Banana 2 (Gemini 3.1 Flash Image) `gemini-3.1-flash-image`: 0.5K $0.045, 1K $0.067, 2K $0.101, 4K $0.151. Batch is about half. — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Nano Banana 2 Lite `gemini-3.1-flash-lite-image`: 1K only, $0.0336 ($0.0168 batch). — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Nano Banana Pro (Gemini 3 Pro Image) `gemini-3-pro-image`: 1K/2K $0.134, 4K $0.24. Batch $0.067 / $0.12. — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing); matches [pixmind](https://www.pixmind.io/posts/nano-banana-pro-pricing-guide-2026) and [benchlm](https://benchlm.ai/media-pricing/nano-banana)
- The original Nano Banana `gemini-2.5-flash-image` ($0.039) is deprecated, with shutdown on **October 2, 2026** (already past). Google recommends migrating to 3.1 Flash Image or Flash Lite Image. — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Official docs recommend Nano Banana 2.1 as the primary model for new projects. They position Nano Banana Pro for "accurate brand consistency and precise creative control." Lite is the fastest and cheapest model but is not built for multi-reference or multi-turn editing. — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation)
- Capabilities from the official docs:
  - Text rendering: "legible, stylized text for infographics, menus, diagrams, and marketing assets."
  - Resolutions: 1K/2K/4K. The value must be written with an uppercase "K".
  - Aspect ratios include 1:1, 4:5, 9:16, 16:9, 3:4, 2:3, 21:9 and others.
  - Every output carries a SynthID watermark.
  - Google Search grounding works on 2.1, 2 and Pro. Image Search grounding works only on 2.1 and 2, and when used you must display `search_suggestions`.
  - Gemini 3 image models always "think" (`thinking_level` is configurable).
  - Multi-turn editing chains turns via `previous_interaction_id` in the **Interactions API** (`client.interactions.create` / `POST /v1beta/interactions`).
  — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation)
- Imagen 4: the Gemini API pricing page did not list Imagen 4. The Vertex pricing page could not be read (truncated). — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)

**Google video:**
- Veo 3.1 (Gemini API; a secondary source cites Google's page as read 2026-10-13), audio included:
  - Standard: $0.40/s at 720p/1080p, $0.60/s at 4K.
  - Fast: $0.10 (720p), $0.12 (1080p), $0.30 (4K).
  - Lite: $0.05 (720p), $0.08 (1080p).
  - An 8 s 1080p clip costs $3.20 on Standard, $0.96 on Fast and $0.64 on Lite.
  — [benchlm Veo](https://benchlm.ai/media-pricing/veo); [magichour](https://magichour.ai/blog/veo-3-pricing). An older page lists $0.75/s, which is probably outdated — [veo3gen](https://www.veo3gen.app/blog/veo-3-1-pricing-plans)
- Gemini Omni Flash `gemini-omni-1.1-flash`: token-billed (video output $17.50 per 1M tokens), about $0.10 per second of 720p. Paid tier only. — [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing). According to secondary sources, Google now suggests Omni Flash as the default and keeps Veo 3.1 for scene extension and last-frame control — [camclo3d](https://camclo3d.com/blog/veo-3-pricing), [layer3labs](https://www.layer3labs.io/guides/veo-3-pricing)

**OpenAI image models (secondary sources, Aug–Oct 2026):**
- GPT Image 2 at 1024×1024: $0.006 (low), $0.053 (medium), $0.211 (high). Output tokens $30 per 1M ($15 batch). — [aireiter](https://aireiter.com/blog/gpt-image-2-api-pricing)
- GPT Image 1.5 at 1024²: $0.009 / $0.034 / $0.133. Batch is half price. — [aifreeapi](https://www.aifreeapi.com/en/posts/gpt-image-1-5-pricing-api)
- Sources disagree on the flagship. One says GPT Image 2.5 is newest ($0.005–0.211 per image) and that GPT Image 1.5 retires Dec 1, 2026 — [costgoat](https://costgoat.com/pricing/openai-images). Another treats GPT Image 2 as the flagship — [modellix](https://www.modellix.ai/blog/openai-image-generation-api-pricing). Reported retirements: GPT Image 1 on Oct 23, 2026 — [pricepertoken](https://pricepertoken.com/gpt-image-pricing); GPT Image 1 Mini on Dec 1, 2026 — [modellix](https://www.modellix.ai/blog/openai-image-generation-api-pricing)

**Others:**
- Flux 2 Pro: about $0.03 per image on fal.ai (Aug 2026); Flux.2 from $0.014/megapixel. — [ud.hk](https://www.ud.hk/en-US/resources/ai/ai-image-cost-per-image-2026-08-03); [cometapi](https://www.cometapi.com/fr/ai-image-api-pricing/)
- Ideogram 4.0 Turbo API: about $0.03 per image. Ideogram 4.0 open weights are non-commercial without a separate license. — [cometapi](https://www.cometapi.com/fr/ai-image-api-pricing/)
- Midjourney: no per-image API; subscriptions only ($10/$30/$60/$120 per month). — [ud.hk](https://www.ud.hk/en-US/resources/ai/ai-image-cost-per-image-2026-08-03)

### Inferences
- Suggested tiering:
  - Bulk variant generation (backgrounds and scenes by segment): Nano Banana 2.1 via the Batch API, about $0.017–0.025 per image.
  - Hero/flagship creatives: Nano Banana Pro.
  - Video: Veo 3.1 Fast or Omni Flash.
  - All of these share the same SDK, the Interactions API and Google Cloud billing.
- Example budget: 500 images/month at 2K on 2.1 batch costs about $12.60. Twenty 8 s 1080p Veo Fast clips cost about $19. Generation cost is negligible compared with media spend.
- Any code still pointing at `gemini-2.5-flash-image` is already past shutdown and must be migrated.

### Gaps
- Imagen 4 current pricing and status (Vertex page not readable). Adobe Firefly API pricing and its IP indemnity terms. Runway, Kling and Sora API pricing. Commercial-use and IP-indemnity terms for Google and OpenAI outputs. None of these were verified in this pass; check the providers' terms pages.
- Independent text-rendering benchmarks (Nano Banana vs Ideogram vs GPT Image), especially for Spanish accents (á, é, ñ). Not found.

## 2. Brand consistency techniques

### Takeaway
Don't ask the model to draw the logo, price or legal text. Use the **"AI background + programmatic overlay"** pattern: the model creates the scene in the brand palette from reference and style images, and code (Satori/`@vercel/og`, sharp, or canvas) renders the logo, Archivo/Instrument Serif copy, price and disclaimers on top. Gemini covers style consistency natively: up to 14 reference images, 3 style references on Pro, and character slots.

### Cited Findings
- Reference capacity: all Nano Banana models accept up to 14 reference images.
  - 2.1 / 3.1 Flash: up to 10 object images + 5 character images.
  - Lite: up to 14 object + 4 character.
  - Pro: up to 6 object images + **up to 3 style references** (no character slots).
  — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation)
- Multi-turn editing via `previous_interaction_id` is the recommended way to iterate on an image. — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation)
- All Gemini outputs carry SynthID. Platforms detect AI content through C2PA metadata (see section 6). — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation); [digitalapplied](https://www.digitalapplied.com/blog/ai-content-labeling-rules-advertisers-2026-reference)

### Inferences
- Proposed brand kit stored in Supabase (`brand_kits` table plus Storage bucket):
  - Hex palette.
  - Font files for overlay rendering.
  - Logo SVG.
  - 3 "style reference" images (burgundy/gold/ivory editorial luxury) for Pro.
  - 6–10 approved product/clinic photos as object references.
  - Negative rules: no needles close-up, no bodies or scales, no before/after, no text in the generated image.
  - A prompt "system preamble" that is always prepended.
- Generate images with no text or minimal text, then overlay with a template engine per aspect ratio. This guarantees exact fonts, colors and character limits, and spelling of Spanish accents. Model text rendering has improved, but legal text and prices must be deterministic.
- Fine-tuning or LoRA is not needed: Gemini offers no user LoRA, and style references plus templates are usually enough. Use Flux LoRA only if the reference-based approach can't hold the look (not verified).
- Guardrails pipeline:
  1. Prompt builder with a locked brand preamble.
  2. Generation.
  3. Automatic QA with a Gemini text/vision model judging the image against a checklist: palette match, no people bodies or before/after, no medical claims, no misspelled text.
  4. Human approval queue (status `draft → review → approved → exported`) with an audit log of approver and timestamp. A regulated medical advertiser needs this audit trail.

### Gaps
- No case studies were found quantifying brand-consistency rates with reference images versus fine-tuning.

## 3. Copy generation: frameworks, variants by segment/geo/plan, character limits, Mexican Spanish

### Takeaway
Generate copy with Gemini text models using structured JSON output and per-platform schemas that enforce hard character limits. Combine hook/angle frameworks (PAS, AIDA, hook-first) with a segment × geo × plan matrix. Validate lengths in code, not in the prompt.

### Cited Findings
- Google Performance Max text assets (official):
  - Headlines: 30 characters, 3–15 (11 recommended), at least one of 15 characters or fewer.
  - Long headlines: 90 characters, 1–5, ideally at least 30 characters.
  - Descriptions: 90 characters, 2–5.
  - Business name: 25 characters.
  — [Google Ads Help: text assets for PMax](https://support.google.com/google-ads/answer/14528373); [Google Ads Help](https://support.google.com/google-ads/answer/13676244)
- Google RSA: up to 15 headlines × 30 characters and 4 descriptions × 90 characters. This figure comes from third-party guides; I did not reach Google's own RSA page. — [fraudblocker](https://fraudblocker.com/articles/google-ads-character-limits-how-to-maximize-your-ads); [Search Engine Land](https://searchengineland.com/google-ads-headlines-guide-455715)
- Meta: primary text about 125 characters, headline about 27–40 characters. These are soft limits: longer text is truncated behind "See more" on mobile. — [firstpier](https://www.firstpier.com/resources/facebook-ad-sizes); [superscale](https://superscale.ai/learn/meta-ad-sizes)
- TikTok ad text: 1–100 characters, including spaces, emojis and hashtags. One source gives a 12-character minimum. Spark Ads use the original post's caption. — [emplifi](https://emplifi.io/resources/blog/tiktok-ad-specs); [udonis](https://www.blog.udonis.co/advertising/tiktok-ad-specs)
- Meta's July 2026 health/wellness update reportedly judges claim text more than the product category. One vendor saw a telehealth ad rejected for "easy weight loss" even though the GLP-1 category was allowed. This is a single vendor's account. — [adligator](https://adligator.com/blog/meta-health-wellness-ad-policy-update-2026)

### Inferences
- Variant matrix example:
  - Segments: weight control / diabetes / wellness-beauty.
  - Geos: CDMX, Monterrey, Guadalajara, rest of Mexico, US Hispanic.
  - Plans: monthly / quarterly / premium.
  - Angles: authority (doctor-led), convenience (100% online, a doctor in your hands), exclusivity (luxury), science (protocols), price/financing.
  - Generate 3–5 hooks per cell, then deduplicate semantically, since Meta rewards distinct concepts (section 5).
- Mexican Spanish rules for the system prompt:
  - Formal "usted" for diabetes and older segments; warm "tú" for wellness/beauty. Never "vosotros".
  - Local vocabulary ("consulta", "agenda", "MXN", "meses sin intereses").
  - Avoid Spain-specific idioms.
  - Banned claims: "bajar X kilos en Y días", "cura", "garantizado", "sin esfuerzo"/"fácil".
  - Mention medical supervision and the cédula profesional or permit number where required.
- Hard caps to enforce in code: RSA/PMax headline ≤30, description ≤90, PMax long headline ≤90, business name ≤25, TikTok ≤100, Meta headline target ≤40 and primary text first line ≤125. Use `responseSchema` with `maxLength` plus a server-side re-check and retry.

### Gaps
- No primary Meta document with exact current character limits per placement (Meta treats them as recommendations). No authoritative 2026 guidance on Mexican Spanish ad tone was found.

## 4. Required formats, sizes and safe zones per platform

### Takeaway
Plan four master ratios: **1:1, 4:5, 9:16 and 1.91:1/16:9**. All are native Nano Banana aspect ratios. Overlay text inside conservative safe zones: for 9:16, keep the top ~14%, bottom ~35% and sides ~6% clear.

### Cited Findings
- Meta feed 4:5 at 1080×1350; some guides cite 1440×1800 as the current design size. — [billo](https://billo.app/blog/meta-ads-safe-zones); [superscale](https://superscale.ai/learn/meta-ad-sizes)
- Meta 9:16 at 1080×1920; one guide uses a 1440×2560 design size. — [moda](https://moda.app/resources/sizes/meta-ad-specs)
- Meta Reels safe zone: about 14% top, 35% bottom, 6% per side. Stories bottom is about 20%. One source claims a unified 9:16 safe zone since March 2026; this is unconfirmed. — [superscale](https://superscale.ai/learn/meta-ad-sizes); [firstpier](https://www.firstpier.com/resources/facebook-ad-sizes); [billo](https://billo.app/blog/meta-ads-safe-zones)
- Meta creative ratios summarized as "the only 4 ratios you need." — [rocketium](https://rocketium.ai/academy/all/meta-creative-specs)
- TikTok in-feed:
  - 9:16, minimum 540×960 (720×1280+ recommended), MP4/MOV, ≤500 MB.
  - Safe zone about 130 px top, 440 px bottom and 44 px right (one source).
  - Recommended duration conflicts across sources: 9–15 s, 60 s max, or up to 10 min.
  — [emplifi](https://emplifi.io/resources/blog/tiktok-ad-specs); [cometly](https://www.cometly.com/post/tiktok-advertising-specs)
- Gemini supports 1:1, 4:5, 9:16, 16:9, 3:4, 21:9 and others natively. — [Gemini image generation docs](https://ai.google.dev/gemini-api/docs/image-generation)

### Inferences
- Generate each concept natively in 1:1, 4:5 and 9:16. Generate 16:9 and crop to 1.91:1 (1200×628) for Google Display/PMax landscape. Composition differs by ratio, so don't just crop 1:1.
- Store safe-zone masks per template and draw overlays only inside them. Optionally run the AI QA check to confirm no key subject sits under the UI zones.

### Gaps
- Google PMax/Display image asset sizes (1200×628, 1200×1200, 960×1200 portrait) and YouTube Shorts specs were not verified from Google pages in this pass. Meta's official Ads Guide and TikTok's Business Help Center were not reached directly.

## 5. Creative testing and fatigue

### Takeaway
After Meta's Andromeda change, practitioners favor few ad sets containing many **conceptually distinct** creatives (about 10–20+ per ad set) over cosmetic tweaks. Fatigue typically sets in within about 2–4 weeks. All of these numbers are vendor benchmarks, not Meta documentation.

### Cited Findings
- Old Meta guidance was 3–6 ads per ad set; practitioners now run 10–20 distinct concepts. — [tryatria](https://www.tryatria.com/blog/meta-andromeda-update)
- Other ranges cited: 5–15 or 20–30 per ad set. — [segwise](https://segwise.ai/blog/meta-andromeda-update-creative-strategy-2026.md); [superads](https://superads.ai/blog/creative-diversity-in-ads)
- Cosmetic changes (a headline swap, a background color) produce high similarity and little incremental reach. The often-repeated "60% similarity triggers suppression" figure is unverified. — [tryatria](https://www.tryatria.com/blog/meta-andromeda-update)
- Practitioners recommend 1–2 ad sets (broad audience plus retargeting). — [chatterbuzz](https://www.chatterbuzzmedia.com/blog/meta-andromeda-creative-targeting/)
- Fatigue arrives in 2–4 weeks, or 2–3 weeks versus the older 6+. Suggested split: "driver" creatives refreshed monthly with 2–3 new versions, plus "explorer" creatives. — [generaxion](https://www.generaxion.com/get-inspired/meta-andromeda/); [medium/tentenco](https://medium.com/@tentenco/meta-ads-strategy-2026-why-andromeda-gem-and-ios-26-broke-the-old-playbook-78cba1ad4820)
- A stat attributed to Meta: 1 ad set with 25 diverse creatives produced 17% more conversions at 16% lower cost than 5 ad sets × 5 creatives. It is repeated secondhand; no primary source was found. — [tryatria](https://www.tryatria.com/blog/meta-andromeda-update)

### Inferences
- Studio target: about 15–25 approved concepts per segment at launch, then 4–8 new concepts per segment every 2–3 weeks. Track frequency and CTR decay per creative, pulling insights back via the Meta Marketing API, and flag fatigue automatically.
- Use Meta Advantage+ creative / dynamic creative and Google RSA/PMax asset rotation to mix text variants. Spend the AI budget on concept diversity, not micro-variants.

### Gaps
- No primary Meta, Google or TikTok documentation found on recommended creative counts or refresh cadence. No health-vertical case studies found.

## 6. AI labeling/disclosure on Meta, TikTok, Google; risks of AI people in health ads

### Takeaway
Labeling is now partly automatic, through C2PA and SynthID-style metadata detection, and partly advertiser-declared:
- Meta auto-labels "AI info" for significant edits or photorealistic AI people.
- TikTok has required labels on ads with realistic AI people or scenes since July 2026.
- Google launched an optional AI-label setting in July 2026.

The bigger risk for EleviaMD is health policy: regulators are actively targeting AI-generated weight-loss imagery (fake results, body comparisons). Do not generate AI people showing bodies, results or before/after. Avoid photorealistic AI "patients" or "doctors" entirely.

### Cited Findings
- Meta: ads made with Meta's gen-AI tools get an "AI info" label for significant edits or photorealistic AI people. Third-party AI is detected via C2PA, reportedly since around June 2026, with the label shown under "About this ad." Sources disagree on the date: one claims March 2026, another calls that an error and dates the update to July 7, 2026. Political and social-issue ads require self-disclosure. All of these are secondary sources. — [mockingbird](https://www.mockingbirdhouse.com/learning/ai-ad-creative/does-meta-allow-ai-generated-ads); [commonthread](https://commonthreadco.com/blogs/coachs-corner/meta-ai-ad-labels-mandatory-disclosure-ecommerce-2026); [digitalapplied](https://www.digitalapplied.com/blog/ai-content-labeling-rules-advertisers-2026-reference)
- TikTok: ad policy updated around July 21, 2026. A disclosure label is mandatory for ads with AI-generated realistic people or scenes, and the ad can't run without it. Misleading AI content is prohibited outright. Synthetic media depicting real private individuals is reportedly banned even when labeled (single source). — [cinerads](https://www.cinerads.com/blog/tiktok-ai-content-policy); [stellarsearch](https://www.stellarsearch.co.uk/insight/tiktoks-ai-ad-disclosure-rules-are-live-what-brands-running-ai-creative-need-to-do-now)
- Google (official, July 2026): advertisers can label creatives directly or use a new AI label setting rolling out across Google Ads, DV360, CM360, Merchant Center and Ads Editor. Using it "doesn't guarantee compliance" with local regulations. Election ads still use the "Altered or synthetic content" checkbox. — [Google Ads policy: Updates to AI labeling requirements (July 2026)](https://support.google.com/adspolicy/answer/17257106?hl=en). Third-party coverage calls the labels mandatory; this is unverified — [techwyse](https://www.techwyse.com/news/platform-updates/google-ai-content-labels-ad-platforms-2026)
- Health and weight-loss risk: in Dec 2025, a bipartisan group of 35 US state attorneys general pressed Meta over misleading AI-generated weight-loss ads. They cited body close-ups, side-by-side comparisons and AI images portraying fake results, and named telehealth firms (Hims & Hers, Noom). — [SC Attorney General](https://www.scag.gov/about-the-office/news/attorney-general-alan-wilson-pushes-meta-to-act-on-misleading-ai-weight-loss-ads/); [Illinois AG](https://illinoisattorneygeneral.gov/news/story/attorney-general-raoul-calls-on-meta-to-remove-misleading-ai-weight-loss-ads); [eMarketer](https://www.emarketer.com/content/meta-faces-scrutiny-over-misleading-weight-loss-drug-ads)
- Compounded GLP-1 ads reportedly face prohibition in most Meta contexts, and telehealth ads must state the product's regulatory pathway. This is a secondary source, unverified. — [auditsocials](https://www.auditsocials.com/blog/meta-drug-pharmaceutical-ads-policy-2026-prescription-otc-pharmacy-authorization)
- Mexico: COFEPRIS with SSPC/CDMX suspended 31,155 irregular online ads, including 24,275 on Facebook and 2,500 on TikTok. Health services and cosmetic procedures were among the flagged categories. — [Excélsior](https://www.excelsior.com.mx/nacional/cofepris-sspc-y-ciudad-mexico-suspenden-mas-31-mil-anuncios-irregulares-medios-digitales); [Milenio](https://amp.milenio.com/policia/cofepris-suspende-mas-de-31-mil-anuncios-en-redes-sociales)
- Tamaulipas state Coepris requires permits for doctors advertising online, with fines up to MXN 35k. This is state level. — [Milenio](https://www.milenio.com/estados/coepris-multa-medicos-tamaulipas-promocion-redes)
- Gemini outputs carry SynthID; platforms use C2PA to auto-detect AI. — [Gemini docs](https://ai.google.dev/gemini-api/docs/image-generation); [fireplaceugc](https://fireplaceugc.com/blog/ai-ad-disclosure-rules)

### Inferences
- Assume Gemini-made creatives may be auto-labeled "AI info" on Meta. Proactively toggle the AI label on Google and TikTok whenever the creative shows realistic people or scenes.
- Safest creative direction for this vertical: AI for still-life, texture, ambient and luxury editorial scenes (product vials without drug branding, clinic ambiance, ivory/gold abstract). Use **real, consented photography** for doctors and patients.
- Never generate before/after imagery, body close-ups, scales or measuring tapes, or "results" visuals. Avoid naming prescription molecules (semaglutide/tirzepatide) in ad copy unless the platform's pharma certification is in place.
- Store per-creative metadata: models used, prompt, reference IDs, AI-label flag and approver. This supports platform appeals and COFEPRIS inquiries.

### Gaps
- Meta's official "AI info for ads" help-center text and exact 2026 before/after rules were not reached directly; secondary sources only. TikTok's official policy page was not reached.
- No COFEPRIS rule specific to AI in advertising was found. Federal advertising permit requirements for health services (Reglamento de la LGS en Materia de Publicidad) were not verified in this pass. EleviaMD's legal team should confirm the permit/leyenda requirements for health-service ads.
