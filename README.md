# LifeAtlas — Global Biodiversity Admin

A Next.js App Router + JavaScript starter for a worldwide biodiversity and nature knowledge platform.

## Organism groups
Plants, animals, mammals, birds, reptiles, amphibians, fish, insects, arachnids, crustaceans, molluscs, fungi, algae, bacteria, archaea, protists and other life forms.

## Included
- Admin login and dashboard
- Species / organism record management
- Universal Species Mongoose model with 16 structured groups
- Add/edit records with a complete JSON editor
- MongoDB CRUD APIs at `/api/species`
- Cloudinary media metadata fields
- Multilingual description fields
- Search by common name, Bangla name, scientific name and record ID
- Public category pages, searchable and paginated species catalogue, and detailed species records
- Public interface localization in English, Bengali, Hindi, Arabic, Spanish, French, Simplified Chinese and Portuguese
- Dynamic SEO metadata, canonical URLs, structured data, sitemap and robots rules
- Optional, environment-configured Google AdSense units

## Run
1. Copy `.env.example` to `.env.local`.
2. Set MongoDB Atlas credentials and admin login. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin before deployment.
3. Run `npm install` then `npm run dev`.
4. Open `http://localhost:3000/login`.

### Public site and search indexing

The public site is available at `/`, `/categories/[key]`, `/species`, and `/species/[slug]`. The species catalogue supports name/record-ID search and pagination. Search-result URLs are marked `noindex,follow`; numbered catalogue pages have their own canonical URLs. Public records marked `seo.seoIndex: false` are excluded from indexing and the generated sitemap. Species pages support custom canonical URLs, but only same-origin canonical URLs are listed in the sitemap. Set `NEXT_PUBLIC_SITE_URL` to the live HTTPS canonical origin so metadata, structured data, and `sitemap.xml` use the correct host. `/robots.txt` excludes admin, API, and login routes. After deployment, verify the canonical host and sitemap, then submit `/sitemap.xml` to Google Search Console and Bing Webmaster Tools.

Public pages include localized title/description and social metadata. Species and category pages emit breadcrumb structured data, and species records emit Taxon structured data when enabled in the admin editor.

The public language menu uses regular links that preserve the current page and query parameters, and selects a language with `?lang=en|bn|hi|ar|es|fr|zh|pt`; changing languages does not depend on client-side event handlers. Interface text is translated for all eight languages; category and species content uses saved translations when available and falls back to English. The dynamic sitemap caches its database-derived entries for one hour.

### Render deployment and admin login

For a Render Node web service, use `npm run build` as the build command and `npm run start` as the start command. Do not use `npm run dev` for deployment; it runs the development server and expects a working Hot Module Replacement WebSocket.

Set `MONGODB_URI`, `MONGODB_DB_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a stable `JWT_SECRET` of at least 32 characters in the Render service's environment settings. Set `ADMIN_PASSWORD` to a strong password of at least 12 characters. After the environment variables are set, run `npm run seed:admin` once from the deployed service shell (or as a one-off command with the same environment) to create the admin record. The command can be run again to update the seeded account password from `ADMIN_PASSWORD`; it stores only a bcrypt hash. Then sign in at `/login`. The app also retains its first-login bootstrap for deployments that have not run the seed command. Never store or commit the plain-text password in the database or source control. The local `.env.local` file is not available to Render.

The homepage banner uses a locally stored, brightness-adjusted photograph by Noah Buscher ([Unsplash source](https://unsplash.com/photos/hands-holding-small-plant-seedling-in-soil-x8ZStukS2PM); [Unsplash License](https://unsplash.com/license)).

### Google AdSense

AdSense is disabled by default. After the site is approved by Google, configure `NEXT_PUBLIC_ADSENSE_ENABLED=true`, `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-...`, and `NEXT_PUBLIC_ADSENSE_SLOT=...`, then redeploy. The same responsive ad slot is used on public catalogue, category, and species pages; the AdSense account meta tag is emitted when a client ID is configured. Configure Google's required certified consent management platform and regional privacy controls before enabling ads where required. The privacy page describes whether ads are currently enabled. Ad serving and approval remain subject to Google's policies and account review.

## Visual image matching API

`POST /api/identify` is a public endpoint and does not require an admin login, session cookie, or authorization token. It compares an uploaded scan with published species reference images using a local ONNX image-embedding model. It is a visual-similarity search, not a confirmed species identification. It returns the existing full species object as `{ "success": true, "data": <species> }`, or `{ "data": {} }` when there is no reference or the best similarity is below the configured threshold. It never creates species or categories.

The Flutter client can keep `API_BASE_URL` ending in `/api` and set `IDENTIFY_ENDPOINT=/identify`. Send exactly one multipart field named `image`; accepted MIME types are JPEG, PNG, WebP, and AVIF, up to 8 MB and 25 megapixels. The scan is processed in memory and is not stored. Enforce a request-body limit of about 8.1 MB at the reverse proxy as well as in the application.

Example: `curl -X POST http://localhost:3000/api/identify -F "image=@scan.jpg"`.

### Model, cache and threshold

- Inference runs inside the existing Node.js Next.js server through `@huggingface/transformers` and ONNX Runtime. The model is `Xenova/clip-vit-base-patch32`, pinned to revision `6b7c523703ae26e39be4b03774966f8571c7f523`, using its q4 ONNX weights. The model card declares the MIT license. No paid AI API is called.
- At first use, the host downloads roughly 64 MB of q4 vision weights from Hugging Face and stores them under `TRANSFORMERS_CACHE_DIR` (default `.cache/transformers`). Give the server outbound HTTPS access to Hugging Face and to the HTTPS hosts used by species reference images. Keep this cache on persistent storage where possible; otherwise every new/ephemeral instance may download the model again.
- Reference image embeddings are persisted in the MongoDB `species_visual_embeddings` collection, keyed by source URL and pinned model revision. Only `media.coverImage`, `media.images`, and `media.gallery` image entries of published species are indexed. A changed URL naturally gets a new embedding. For media replaced at the same URL or after model changes, regenerate the cache with `npm run identify:refresh -- --force`.
- `IDENTIFY_MIN_SIMILARITY` is required; without it the endpoint returns `503` rather than guessing a cutoff. It is a cosine-similarity threshold (`-1` to `1`), **not** a confidence percentage. Calibrate it on a representative, labelled validation set from your own species/media: include varied true matches and out-of-catalogue/visually similar negatives, examine the best-match cosine scores, select a cutoff that meets your acceptable false-positive rate, and confirm it on a separate holdout set. Recalibrate when the model, quantization, reference population, or capture conditions materially change. Do not display the similarity as a probability.

### Setup and deployment

1. Add a calibrated `IDENTIFY_MIN_SIMILARITY` and a writable/persistent `TRANSFORMERS_CACHE_DIR` in the server environment. Keep model/data cache paths out of source control.
2. With `MONGODB_URI` and `MONGODB_DB_NAME` configured, install dependencies and optionally precompute all published reference embeddings: `npm install`, then `npm run identify:refresh`. This also creates the collection index; the API will compute and cache missing references on demand if you skip the warm-up.
3. Build and run the existing Node deployment: `npm run build`, `npm run start`. Use Node.js 22.x or newer. This endpoint requires the Node.js runtime (not static export or Edge) and can take longer on the first request while model files download and uncached references are embedded.
4. For production, provide at least 4 GB RAM and 2 CPU cores as a starting point for the q4 model and ONNX inference; measure and scale for the number of references and request concurrency. Configure the reverse proxy/body limit and request timeout to allow an 8 MB image and first-run inference. Serverless/ephemeral hosts need a model cache strategy and sufficient execution time; each isolated instance may otherwise download/load its own model. MongoDB stores embeddings, while uploaded scans remain request-memory-only.

Run focused tests with `npm run test:identify`. With MongoDB configured and at least one published species with an accessible reference image, run `npm run test:identify:integration` (or pass a published species slug after `--`). This read-only integration check runs the local model on an actual database reference image and checks that a synthetic image does not match that species. It uses a strict test-only threshold of `1` by default; set `IDENTIFY_TEST_MIN_SIMILARITY` to test another cutoff. It does not configure or change the API's production threshold.

### Known limitations

CLIP is a general-purpose visual model, not a species-trained classifier. Similar-looking species, image backgrounds, lighting, scale, lifecycle, and geographic coverage can yield misleading similarities; the best returned record is only a candidate, and no-match is possible. It cannot reliably identify microscope-only organisms such as bacteria without suitable microscope reference images and a model trained or validated for that imaging domain. Do not use this endpoint as a substitute for expert or laboratory identification.

## Notes
- The public web catalogue is included alongside the admin/backend tools; it is not a mobile app.
- The universal model supports common organism data and domain-specific details through structured shared fields and `customFields`. For very large production deployments, split high-volume subdomains into dedicated collections and use referenced translation/media collections.
- Mineral, rock, fossil and ecosystem catalogues are not biological species. They should be modelled as separate `NatureEntity` types/collections rather than forcing them into the biological Species taxonomy.
- Cloudinary signed upload endpoints, production RBAC, audit logs, CSRF protection, rate limiting, schema validation and tests remain to be implemented before public production deployment.
- Use reviewed scientific sources for taxonomy, conservation, toxicity and health-related claims. Unknown values must remain unknown.
