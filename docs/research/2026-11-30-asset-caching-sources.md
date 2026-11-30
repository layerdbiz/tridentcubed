# Asset caching: primary sources (2026-11-30)

Every source below was read on 2026-11-30. Quotes are verbatim. Where the
answer comes from code rather than prose, the file is the published npm
tarball of the version this repo pins: `@sveltejs/adapter-vercel@7.0.5`,
`@sveltejs/kit@3.4.1`, `workbox-precaching@7.4.1`, `@supabase/storage-js@2.120.0`.

## A. Vercel

### 1. How Edge (now "CDN") Requests and Fast Data Transfer are counted and billed

- **Naming.** Vercel's docs now call Edge Requests "CDN Requests". CDN pricing
  covers "**Fast Data Transfer**: Data sent between the CDN and the visitor's
  device", "**Fast Origin Transfer**: Data sent between the CDN and Vercel
  Functions" and "**CDN Requests**: Requests the CDN processes."
  https://vercel.com/docs/manage-cdn-usage
- **Cache HITs count as CDN Requests and Fast Data Transfer.** "Any request made
  to Vercel will incur a CDN Request. Requests to static assets incur the same
  Fast Data Transfer usage if the response is cached or uncached. Further,
  Vercel automatically adds etags to all responses" (FAQ "Do cached responses
  affect usage?"). https://vercel.com/pricing. Also: "Static assets and
  functions all incur CDN Requests." https://vercel.com/docs/manage-cdn-usage
- **Cache HITs do not count as Function invocations.** "If the function response
  is cached, it will not run and incur a Function invocation or any GB/hrs of
  duration." https://vercel.com/pricing
- **Fast Data Transfer size.** "calculated based on the full size of each HTTP
  request and response transmitted to or from Vercel's CDN. This includes the
  body, all headers, the full URL and any compression."
  https://vercel.com/docs/manage-cdn-usage
- **304s: unconfirmed.** No page says outright whether a 304 is billed as a CDN
  Request. The guide on reducing CDN Requests lists 304s as a sign of repeat
  fetches: "Pay attention to responses with a 304 status code on repeated
  requests paths. This indicates content that has been fetched multiple times".
  An ETag lets "the CDN … answer repeat requests with `304 Not Modified` instead
  of re-sending the body". That saves bytes, not requests.
  https://vercel.com/docs/manage-cdn-usage
- **What Pro includes.** "$20/month Pro platform fee", which covers "1 deploying
  team seat" and "$20/month in usage credit". The credit "applies to all managed
  infrastructure billable resources from the first unit you use".
  https://vercel.com/docs/plans/pro-plan
  - CDN, per the docs: "Pro includes the lowest capacity tier at no extra cost,
    with a capacity of 1 million CDN requests and 1 TB of data transfer each
    month." https://vercel.com/docs/plans/pro-plan. The Flat Rate CDN tiers are
    "Included with Pro | 1M | 1 TB", "$20/mo | 10M | 50 TB", "$100/mo | 50M |
    50 TB" and "$300/mo | 150M | 50 TB". A tier covers CDN requests, Fast Data
    Transfer, Blob Data Transfer and Sandbox Data Transfer.
    https://vercel.com/docs/pricing/flat-rate-cdn
  - **Conflict.** The marketing page gives Pro CDN Requests as "10M / month
    included; then starting at $2 per 1M" and Fast Data Transfer as "1TB / month
    included; then starting at $0.15 per GB". https://vercel.com/pricing
  - Going over a tier: "If your total usage for a billing cycle exceeds your
    monthly capacity, Vercel moves you to a higher tier at the start of the next
    cycle. Occasional spikes don't trigger an upgrade." Flat Rate is not
    eligible for "Large-scale delivery of media or files where such delivery
    constitutes a majority of bandwidth usage". In that case Vercel may "Move
    projects onto its Flex CDN tier".
    https://vercel.com/docs/pricing/flat-rate-cdn
  - Function invocations: "Pro doesn't include allowances for Active CPU,
    Provisioned Memory, or Invocations". Invocations are "$0.60 per million,
    subject to your monthly Pro usage credit".
    https://vercel.com/docs/functions/usage-and-pricing
  - Image Optimization: Pro has no allowance. On demand it costs "$0.05 -
    $0.0812 per 1K" transformations, "$0.40 - $0.64 per 1M" cache reads and
    "$4.00 - $6.40 per 1M" cache writes. "Image transformations are billed for
    every cache MISS and STALE". Delivered images also incur Fast Data Transfer
    and CDN Requests. Limits: transformed images up to 10 MB, source images up
    to 8192 px, and only jpeg, png, webp and avif sources are optimized.
    https://vercel.com/docs/image-optimization/limits-and-pricing
- **Overage, on demand.** "Fast Data Transfer | 1 GB for $0.15 - $0.35", "CDN
  Requests | 1,000,000 Requests for $2.00 - $3.20" and "Fast Origin Transfer |
  1 GB for $0.06 - $0.43". https://vercel.com/docs/pricing/regional-pricing.
  For iad1 (Washington D.C.), the default function region: $0.15 per GB of
  Fast Data Transfer, $2.00 per 1M CDN Requests, $0.06 per GB of Fast Origin
  Transfer, $0.128 per hour of Active CPU and $0.0106 per GB-hr of memory.
  https://vercel.com/docs/pricing/regional-pricing/iad1
- **Spend management.** "New Pro teams start with a default spend amount of
  $200 … It sends notifications and does not pause your projects."
  https://vercel.com/docs/pricing/manage-and-optimize-usage

### 2. Cache-Control for `/_app/immutable/*`, prerendered routes, and function responses

- **`/_app/immutable/*`.** adapter-vercel 7.0.5 (`index.js`) writes a route with
  `src: /${appDir}/immutable/.+` and header `'cache-control': 'public,
  immutable, max-age=31536000'`. A later route turns any unmatched
  `/_app/immutable/*` path into a `404` with `cache-control: no-store`, "so a
  missing asset isn't cached for a year". Source: the npm tarball
  https://registry.npmjs.org/@sveltejs/adapter-vercel/-/adapter-vercel-7.0.5.tgz
- **Prerendered routes.** The adapter writes them as static files and sets no
  cache-control of its own (same file). Vercel's default is "`cache-control:
  public, max-age=0, must-revalidate` which instructs both the CDN and the
  browser not to cache." https://vercel.com/docs/caching/cache-control-headers.
  Static files, though, "are **automatically cached on Vercel's global
  network** for the lifetime of the deployment after the first request", and
  "Vercel **doesn't allow bypassing the cache for static files** by design."
  https://vercel.com/docs/caching/cdn-cache
- **Function responses with `s-maxage`: yes, the CDN caches them.** A function
  response is cached when it carries "`Cache-Control` headers with **any** of
  the following directives: `s-maxage=N` …". The cacheable-response criteria
  are a `GET` or `HEAD` request, no `Authorization` header, status
  200/404/410/301/302/307/308, at most 10MB, no `set-cookie`, no `private`,
  `no-cache` or `no-store`, no `Vary: *`, and no `Vary` on `Cookie`. Limits:
  "Max cacheable response size: **10MB**" and "Max cache time: **1 year**". The
  cache is "segmented by region" and is "best-effort and not guaranteed".
  https://vercel.com/docs/caching/cdn-cache
- **What the browser sees.** "If only `Cache-Control` is used, Vercel strips the
  `s-maxage` directive from the header before it's sent to the client."
  `CDN-Cache-Control` is honoured by Vercel and passed downstream.
  `Vercel-CDN-Cache-Control` applies to Vercel only and is not forwarded. With
  `private`, the response "can only be cached by the client and **not by
  Vercel's CDN**". https://vercel.com/docs/caching/cache-control-headers
- **Every deploy starts with a cold cache.** The cache key includes "The unique
  deployment URL". https://vercel.com/docs/caching/cdn-cache/purge. Also:
  "Vercel scopes cached responses to the deployment that produced them".
  https://vercel.com/docs/caching/cache-status

### 3. Skew Protection: the `__vdpl` cookie and the `x-deployment-id` header

- **Plans and defaults.** Available on Pro and Enterprise. "The default maximum
  age is 12 hours on Pro". The maximum age can be raised "up to your project's
  Deployment Retention limit". https://vercel.com/docs/skew-protection
- **How the ID travels.** For Next.js and Astro, the framework adds "a `?dpl=`
  query parameter or an `x-deployment-id` header". For SvelteKit, "Your browser
  sends a `__vdpl` cookie with every request to the same domain", which pins
  "Framework-managed requests and your custom `fetch()` calls".
  https://vercel.com/docs/skew-protection
- **What happens to a request carrying the ID.** "When Vercel receives a request
  with the `__vdpl` cookie set, it routes that request to the deployment ID
  stored in the cookie." Exceptions:
  - "**Skew Protection doesn't pin full-page navigations.**" A top-level
    document request gets "the latest production deployment … whichever way the
    request carries the deployment ID".
  - When the requested deployment "no longer exists or is older than the
    configured maximum age … Vercel ignores the requested deployment and serves
    the request from the deployment currently assigned to the domain".
  - "By default, Skew Protection ignores the deployment ID on cross-origin
    requests".
  - "All tabs of a browser share one `__vdpl` cookie."
  https://vercel.com/docs/skew-protection
- **What adapter-vercel 7.0.5 does.** When `VERCEL_SKEW_PROTECTION_ENABLED` is
  set, every response to a request with `Sec-Fetch-Dest: document` appends two
  cookies: `__vdpl=<VERCEL_DEPLOYMENT_ID>; Path=<base>/; SameSite=Strict;
  Secure; HttpOnly` and an empty `__vdpl=; Path=/_app/version.json`. The second
  is the "empty cookie that lets version checks bypass skew protection"
  (`index.js`, tarball above). SvelteKit's docs say the same:
  "(`updated.current` is exempted from this behaviour, and so will continue to
  report new deployments.)" https://svelte.dev/docs/kit/adapter-vercel

### 4. Vercel's position on a reverse proxy (Cloudflare orange cloud) in front

Source: "Using Cloudflare and other reverse proxies with Vercel", last updated
2026-11-13.
https://vercel.com/kb/guide/can-i-use-a-proxy-on-top-of-my-vercel-deployment

- **Supported, but discouraged.** "We recommend connecting directly where
  possible, but you can place a proxy in front of Vercel. An external proxy
  introduces security, caching, and operational tradeoffs." The guide's
  section heading is "Why is another CDN or proxy in front of Vercel not
  recommended?"
- **Firewall and security.** The guide warns of "Reduced security visibility".
  "The Bot Protection managed ruleset does not work when a reverse proxy is
  placed in front of Vercel." "Verified Proxy does not restore all the security
  signals available when visitors connect directly to Vercel." The docs page
  adds: "**We do not recommend** placing a reverse proxy server in front of your
  Vercel project". It lists that the CDN "**loses visibility**", that "Real
  end-user IP addresses cannot be accurately identified", that attack traffic
  "can be forwarded to the Vercel project and cause usage spikes", and that
  "Vercel's firewall cannot automatically purge the cache".
  https://vercel.com/docs/security/reverse-proxy
- **Caching.** Under "Two independently managed caches": "A deployment or cache
  invalidation on Vercel does not automatically update that external cache."
  The external CDN "might serve HTML from an earlier deployment while
  forwarding requests for its assets to the current deployment". The guide
  advises "Start with external caching disabled unless you have a specific
  requirement for it" and says to "Never cache" `/.well-known/vercel/*`.
- **SSL mode.** "Use **Full (strict)**". "Flexible mode can cause a redirect
  loop". "Vercel's automatic HTTP-to-HTTPS redirect can't be disabled".
  https://vercel.com/docs/security/reverse-proxy
- **Verified Proxy.** Cloudflare is a supported "Verified Proxy Lite" provider
  (header `CF-Connecting-IP`, "No additional configuration required"), on all
  plans. https://vercel.com/docs/security/reverse-proxy
- **Preview URLs.** "Verified Proxy does not block direct access" to deployment
  URLs. Protection has to be checked "across production, preview, custom, and
  deployment domains".
- **Skew Protection.** Neither page mentions Skew Protection.
- **Support.** "Vercel Support does not debug third-party proxy services. For
  performance or reliability issues, our Support Terms require direct use of
  the Vercel CDN and DNS configured according to Vercel's documentation."
- **What Vercel recommends instead.** "You can keep Cloudflare as your DNS
  provider without enabling its reverse proxy": set the records to "**DNS
  only**".

## B. Cloudflare (free plan)

### 5. What a proxied (orange cloud) record caches on the free plan

- **Extensions cached by default.** Caching is decided by file extension only.
  The list is 7Z, AVI, AVIF, APK, BIN, BMP, BZ2, CLASS, CSS, CSV, DOC, DOCX,
  DMG, EJS, EOT, EPS, EXE, FLAC, GIF, GZ, ICO, ISO, JAR, JPG, JPEG, JS, MID,
  MIDI, MKV, MP3, MP4, OGG, OTF, PDF, PICT, PLS, PNG, PPT, PPTX, PS, RAR, SVG,
  SVGZ, SWF, TAR, TIF, TIFF, TTF, WEBM, WEBP, WOFF, WOFF2, XLS, XLSX, ZIP and
  ZST. "Cloudflare only caches based on file extension and not by MIME type.
  The Cloudflare CDN does not cache HTML or JSON by default."
  https://developers.cloudflare.com/cache/concepts/default-cache-behavior/
- **Origin headers are honoured.** Cloudflare does not cache when
  "`Cache-Control` header is set to `private`, `no-store`, `no-cache`, or
  `max-age=0`", when "The Set-Cookie header exists", or for non-`GET` requests.
  Origin Cache Control: "Free, Pro, and Business customers have this option
  enabled by default and cannot disable it." `s-maxage` "overrides the maximum
  age specified by either the `max-age` directive or the `Expires` header" in
  shared caches. It also "disables `stale-while-revalidate`". `immutable` "has
  no effect on public caches like Cloudflare". `Vary` is ignored except
  `accept-encoding` unless configured.
  https://developers.cloudflare.com/cache/concepts/cache-control/.
  Cloudflare also reads `CDN-Cache-Control` and `Cloudflare-CDN-Cache-Control`
  ahead of `Cache-Control`.
  https://developers.cloudflare.com/cache/concepts/cdn-cache-control/
  Vercel strips `s-maxage` from `Cache-Control` unless `CDN-Cache-Control` is
  also set (A2), so Cloudflare would not see it.
- **Cache Rules on the free plan.** "Number of rules | 10". Cache Rules "require
  that you proxy the DNS records".
  https://developers.cloudflare.com/cache/how-to/cache-rules/. The Edge TTL
  options are "Use cache-control header if present…" or "Ignore cache-control
  header and use this TTL".
  https://developers.cloudflare.com/cache/how-to/cache-rules/settings/. "A
  Cache Rule with an Edge Cache TTL setting that ignores origin cache-control
  overrides these directives, same as it does for `Cache-Control: no-store`",
  where "these directives" are `no-store` or bare `private` in a
  `CDN-Cache-Control` header. Without that override, a `Cache-Control: private`
  origin response is `BYPASS`.
  https://developers.cloudflare.com/cache/concepts/cache-responses/.
  "Minimum Edge Cache TTL | 2 hours" on Free.
  https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/
- **Browser Cache TTL.** The default is 4 hours. Cloudflare "overrides any
  `Cache-Control` or `Expires` headers … if: The value of the `Cache-Control`
  header from the origin web server is less than the **Browser Cache TTL**
  setting" or if none is sent. The **Respect Existing Headers** setting stops
  this. A Cache Rule value "will be ignored if `Cache-Control: max-age` is
  higher".
  https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/set-browser-ttl/
- **Largest cacheable file.** "Free, Pro and Business customers have a limit of
  512 MB." Max upload size on Free is 100 MB.
  https://developers.cloudflare.com/cache/concepts/default-cache-behavior/

### 6. Does proxying reduce requests reaching the origin?

Yes, for cached hits. `HIT` means "The resource was found in Cloudflare's
cache". `MISS` means it "was served from the origin web server". `DYNAMIC`
means "the request went to the origin web server without a cache lookup".
https://developers.cloudflare.com/cache/concepts/cache-responses/

Request collapsing: "Only the first request is forwarded to the origin". This
holds per data center.
https://developers.cloudflare.com/cache/concepts/default-cache-behavior/

Every request that does reach Vercel is still a Vercel CDN Request (A1).

### 7. Video and large files on the free plan: current terms

The Service-Specific Terms, section "Content Delivery Network (Free, Pro, or
Business)", last updated September 28, 2026, say:

> "Unless you are an Enterprise customer, Cloudflare offers specific Paid
> Services (e.g., the Developer Platform, Images, and Stream) that you must use
> in order to serve video and other large files via the CDN. Cloudflare
> reserves the right to disable or limit your access to or use of the CDN, or
> to limit your End Users' access to certain of your resources through the
> CDN, if you use or are suspected of using the CDN without such Paid Services
> to serve video or a disproportionate percentage of pictures, audio files, or
> other large files. We will use reasonable efforts to provide you with notice
> of such action."

https://www.cloudflare.com/service-specific-terms-application-services/

The old Self-Serve Subscription Agreement §2.8 wording no longer appears. This
clause in the Service-Specific Terms is its successor.

Cloudflare's explainer page: "From the beginning, we prohibited streaming
video content using our bandwidth."
https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/

### 8. R2

- **Free tier, per month.** "Storage | 10 GB-month / month", "Class A Operations
  | 1 million requests / month" and "Class B Operations | 10 million requests /
  month". It covers Standard storage only.
- **Paid rates (Standard).** Storage $0.015 / GB-month, Class A $4.50 / million,
  Class B $0.36 / million. "There are no charges for egress bandwidth for any
  storage class." `GetObject` and `HeadObject` are Class B. Usage is rounded up
  to the next billing unit. https://developers.cloudflare.com/r2/pricing/
- **r2.dev vs a custom domain.** `r2.dev` is "rate-limited and should only be
  used for development purposes". "To use features like WAF custom rules,
  caching, access controls, or Bot Management, you must configure your bucket
  behind a custom domain." The domain "must have been added as a zone in the
  same account as the R2 bucket".
  https://developers.cloudflare.com/r2/buckets/public-buckets/
- **Caching on a custom domain.** "By default, only certain file types are
  cached." Cloudflare suggests Smart Tiered Cache, which "reduces the number of
  requests that reach R2". "Free, Pro, and Business plans have a limit of 512 MB
  per file". "When you connect a Custom Domain, your R2 bucket becomes publicly
  accessible."
  https://developers.cloudflare.com/cache/interaction-cloudflare-products/r2/
- **Presigned URLs for private objects.** Expiry runs "from 1 second to 7 days
  (604,800 seconds)". "Presigned URLs work with the S3 API domain
  (`<ACCOUNT_ID>.r2.cloudflarestorage.com`) and cannot be used with custom
  domains. If you need authentication with R2 buckets accessed via custom
  domains (public buckets), use the WAF HMAC validation feature (requires Pro
  plan or above)."
  https://developers.cloudflare.com/r2/api/s3/presigned-urls/

### 9. Cache purge on the free plan

- **Methods.** Free has "URL, Hostname, Tag, Prefix, and Purge Everything".
- **Single-file (URL) purge limits on Free.** "800 URLs per second", with at
  most 100 per request.
- **Hostname, tag, prefix and everything on Free.** "5 requests per minute",
  bucket size 25.
- https://developers.cloudflare.com/cache/how-to/purge-cache/
- **API token.** The Zone permission is "Cache Purge | Grants access to purge
  cache".
  https://developers.cloudflare.com/fundamentals/api/reference/permissions/

## C. Supabase Storage

### 10. Buckets, signed URLs and the Smart CDN

- **Public vs private.** A public bucket "bypasses access controls for both
  retrieving and serving files". "Buckets are private by default". A private
  bucket can be read only through a user JWT, which is subject to RLS, or
  through a signed URL.
  https://supabase.com/docs/guides/storage/buckets/fundamentals
- **Signed URLs.** They are created with `createSignedUrl(path, seconds)`. "You
  can't revoke individual signed URLs." The fix is to delete, move or rename
  the object, or rotate the signing key.
  https://supabase.com/docs/guides/storage/serving/downloads
- **Smart CDN.** "Smart CDN caching is automatically enabled for Pro Plan and
  above." Free is listed as "Basic CDN" (https://supabase.com/pricing). "the
  asset is cached on the CDN for as long as possible". Changes "can take **up to
  60 seconds**" to invalidate.
  https://supabase.com/docs/guides/storage/cdn/smart-cdn
- **Private and authenticated objects are cached, per URL or JWT.**
  - Signed URLs: "Smart CDN treats each unique token as a separate cache key". "If
    you generate a new signed URL on every request, the cache will never be warm
    and every request hits the origin." "Revoking or expiring a token does not
    purge its CDN cache entry."
  - Authenticated endpoint: "The CDN caches the response based on the user's
    access at the time of the request, and keeps serving it until the JWT
    expires."
  - https://supabase.com/docs/guides/storage/cdn/smart-cdn
  - For private buckets, the next user's request is a "Cache miss, because each
    user can have different security policies".
    https://supabase.com/docs/guides/storage/cdn/fundamentals
- **Cache-Control.** The `cacheControl` upload option is documented in the SDK
  as "The number of seconds the asset is cached in the browser and in the
  Supabase CDN. This is set in the `Cache-Control: max-age=<seconds>` header.
  Defaults to 3600 seconds." The code default is
  `DEFAULT_FILE_OPTIONS = { cacheControl: '3600', … }` (`@supabase/storage-js`
  2.120.0, `src/lib/types.ts` and `src/packages/StorageFileApi.ts`). The docs
  add: "You can still control how long assets are stored in the browser using
  the `cacheControl` option … The default TTL is typically set to 1 hour".
  https://supabase.com/docs/guides/storage/cdn/smart-cdn
- **Manual purge.** Pro and above, using the secret key.
  https://supabase.com/docs/guides/storage/cdn/purge-cdn-cache

### 11. Egress and image transformations

- **Egress.** "$0.09 per GB per month for uncached egress, $0.03 per GB per month
  for cached egress". Pro quota: "250 GB / 250 GB" (uncached / cached). Free:
  "5 GB / 5 GB". "Cached egress is egress that is served from our CDN via cache
  hits." https://supabase.com/docs/guides/platform/manage-your-usage/egress
- **Image transformations.**
  - Plans: "currently enabled for Pro Plan and above". Pricing: "$5 per 1,000
    origin images", with a Pro quota of 100.
  - Billing unit: you are billed "for the number of distinct images transformed
    during the billing period, regardless of how many transformations each image
    undergoes".
  - Limits: "Width and height must be an integer value between 1-3000. The image
    size cannot exceed 50MB. The image resolution cannot exceed 110MP."
  - Format: automatic output is WebP. The page says "We currently only support
    WebP. AVIF support will come in the near future", but its format table lists
    AVIF as a result format.
  - https://supabase.com/docs/guides/storage/serving/image-transformations
  - https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations

### 12. Custom domain add-on

"$0.0137 per hour ($10 per month)", billed per active domain hour. It is "not"
covered by the Spend Cap.
https://supabase.com/docs/guides/platform/manage-your-usage/custom-domains

It covers Storage: "your Storage objects at
`https://api.example.com/storage/v1/object/public/your_file_path.ext`". It is
"a paid add-on for projects on a paid plan", and "Custom domains can only be
powered by CNAME records." https://supabase.com/docs/guides/platform/custom-domains

## D. Browser and service worker

### 13. Does `cache.addAll` in a service worker's install event use the HTTP cache?

- **Yes, per the specs.** The Service Worker spec's `addAll` steps build each
  request with the `Request` constructor and fetch it. When called from a
  service worker they set the "service-workers mode to "none"", and they never
  change the cache mode. https://w3c.github.io/ServiceWorker/#cache-addAll.
  A request's cache mode "Unless stated otherwise … is "default"". "Fetch will
  inspect the HTTP cache on the way to the network. If the HTTP cache contains a
  matching fresh response it will be returned."
  https://fetch.spec.whatwg.org/#concept-request-cache-mode
  - So a hash-named file still fresh in the HTTP cache under `max-age=31536000,
    immutable` is returned without a network request.
- **Workbox differs by entry.** In `workbox-precaching` 7.4.1
  (`PrecacheController.ts`), `entry.revision ? 'reload' : 'default'`. Entries
  with a separate revision bypass the HTTP cache. Hash-named entries
  (`revision: null`) use `default`.
- **Reasons it can still go to the network.**
  - "There is no guarantee that the content of your origin/domain stays in the
    HTTP cache for a long time. For example, a user may purge the cache …
    or triggering a hard-reload on a page."
    https://web.dev/articles/service-worker-caching-and-http-caching
  - The same article gives the lookup order: the service worker cache first,
    then the HTTP cache, then the network. A request a service worker answers
    from Cache Storage never consults the HTTP cache.
- **Safari and WebKit.** "cookies and HTTP cache are currently not subject to
  the policy below — for example, they are not bounded by quota". The Cache API
  origin quota is "up to 60% of the total disk space" for a browser app and "up
  to 15%" for other apps. A Home Screen web app "has the same origin quota and
  overall quota as when it is opened in a browser app". Eviction follows "a
  least-recently-used policy" under quota or storage pressure, unless
  persistent mode is granted.
  https://webkit.org/blog/14403/updates-to-storage-policy/. On ITP's 7-day cap:
  "Web applications added to the home screen are not part of Safari and thus
  have their own counter of days of use."
  https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- **Size.** No first-party number for the HTTP cache size limit was found.

### 14. Precaching only changed files between versions

- **Workbox.** "workbox-precaching will look at the new list and determine which
  assets are completely new and which of the existing assets need updating,
  based on their revisioning. Any new assets, or updating revisions, will be
  added to the cache during the new service worker's install event." Stale
  entries are removed in `activate`, "ensuring the user has the latest assets,
  and only downloading the files that have changed". URLs that "already include
  versioning information (like a content hash) are used as cache keys without
  any further modification".
  https://developer.chrome.com/docs/workbox/modules/workbox-precaching
- **web.dev's update patterns.** "Changed assets update: only the assets that
  have changed since the last update get replaced in cache. It is often
  implemented using a library such as Workbox. It involves creating a list of
  cached files, a hash representation of the file, and timestamps."
  https://web.dev/learn/pwa/update
- **SvelteKit.** The sample service worker uses `const CACHE =
  \`cache-${version}\``. On install it runs `cache.addAll(ASSETS)` for every
  `immutable` and `assets` file (from `$app/manifest` in Kit 3). On activate it
  deletes every other cache. The docs warn: "Since browsers will empty caches if
  they get too full, you should also be careful about caching large assets like
  video files." They also note: "Browsers check for an updated service worker
  when a full-page navigation happens within its scope … Client-side
  navigations are neither". https://svelte.dev/docs/kit/service-workers
- **Copying unchanged entries.** No first-party page documents copying unchanged
  hash-named entries from an old Cache Storage cache into a new one. Workbox
  instead keeps one precache and downloads only new or changed entries.

### 15. Does `fetch(url, { cache: 'no-store' })` always go to the network?

For the HTTP cache, yes. Fetch spec: ""no-store" Fetch behaves as if there is
no HTTP cache at all." On the way out it adds `Cache-Control: no-cache` and
`Pragma: no-cache` if those headers are absent.
https://fetch.spec.whatwg.org/#concept-request-cache-mode

MDN: "The browser fetches the resource from the remote server without first
looking in the cache, and will not update the cache with the downloaded
resource." https://developer.mozilla.org/en-US/docs/Web/API/Request/cache

Cache mode governs only the HTTP cache. A page's request still passes through
a controlling service worker's `fetch` handler first (D13 order).

Vercel's CDN ignores `Pragma: no-cache` on requests ("doesn't change its
caching behavior"). https://vercel.com/docs/caching/cache-control-headers

## E. SvelteKit

### 16. What `@sveltejs/enhanced-img` covers

"As a build plugin, `@sveltejs/enhanced-img` can only optimize files located on
your machine during the build process. If you have an image located elsewhere
(such as a path served from your database, CMS, or backend), please read about
loading images dynamically from a CDN."

For those images: "Using a content delivery network (CDN) can allow you to
optimize these images dynamically … but it may involve some setup overhead and
usage costs." The best-practice list suggests one may "display user-submitted
content with a dynamic approach", and adds: "Consider serving all images via CDN
regardless of the image optimization types you use."
https://svelte.dev/docs/kit/images

### 17. `updated` and version polling

In SvelteKit 3 this is the `version` option of the `sveltekit()` Vite plugin.
`pollInterval` "default `3600000`. The interval in milliseconds to poll for
version changes. If this is `0`, no polling occurs. SvelteKit also checks for
new versions on server responses (via the `x-sveltekit-version` header) and
when the tab regains focus or becomes visible".
https://svelte.dev/docs/kit/@sveltejs-kit-vite#version

The file fetched is `${assets}/_app/version.json`, with request header
`cache-control: no-cache`. It is emitted at build as `{ version: kit.version.name }`.
Checks also run on `visibilitychange` (when the tab becomes visible) and on
`focus`. Sources: kit 3.4.1, `src/runtime/app/state/client.svelte.js`,
`src/exports/vite/build/index.js` and `src/runtime/client/client.js`.

On Vercel with Skew Protection, the adapter's empty `__vdpl` cookie on
`/_app/version.json` keeps this check unpinned (A3).

## Unconfirmed

1. Whether a `304` counts as a billed Vercel CDN Request. It is implied by the
   "Optimizing CDN Requests" text but never stated.
2. Pro's included CDN Requests. The docs say 1M (Flat Rate CDN included tier);
   vercel.com/pricing says 10M. It is also unconfirmed whether the included
   tier applies without switching Flat Rate CDN on in Billing.
3. Whether Skew Protection (`__vdpl` routing) behaves the same behind a
   Cloudflare proxy. Vercel's proxy pages do not mention it.
4. Whether Vercel's CDN caches a document response that the adapter's route
   appends `Set-Cookie: __vdpl` to. The cacheable-response criteria exclude
   `set-cookie`.
5. The exact `Cache-Control` header on prerendered SvelteKit HTML, inferred to
   be Vercel's default because the adapter sets none. Not live-checked.
6. Whether a service worker's install-time fetch of a file that exists only in
   the newer deployment, sent with an older deployment's `__vdpl` cookie, is
   served or 404s.
7. Whether an iOS Home Screen web app shares Safari's HTTP cache, and any
   first-party HTTP cache size limits for Safari or Chrome.
8. Whether R2 behind a custom domain counts as the "Developer Platform" paid
   service that the CDN large-file clause names. R2 is not named in the clause.
9. Whether Cloudflare's default 4-hour Browser Cache TTL rewrites
   `Cache-Control` on responses it does not cache (`DYNAMIC`, such as HTML).
10. Cloudflare's own pages disagree on `max-age=0`. The default-behavior page
    lists it under "Cloudflare **does not** cache the resource when"; the
    Origin Cache Control table says that with it enabled (the Free default) it
    "Caches and always revalidates."
11. Supabase image transformation AVIF output (prose says WebP only; table says
    AVIF).
