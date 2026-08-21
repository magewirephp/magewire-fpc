# TL;DR

Magewire V3 full-page-cache compatibility is implemented as a cache-first hybrid.
A valid browser cache entry restores component HTML and its signed snapshot
without a Magewire request; a cold or invalid entry falls back to Magewire 3.4
lazy loading and stores the successful result.

The implementation, README, tests, and Magento FPC integration proof are
available for review in draft pull request #1.

# Context

- Started: 2026-08-20
- Initial type: Feature
- Current type: Feature
- Branch: `feat/cache-first-fpc`
- Draft PR: [#1](https://github.com/magewirephp/magewire-fpc/pull/1)
- Source proposal: [magewirephp/magewire#210](https://github.com/magewirephp/magewire/pull/210)
- Repository: [magewirephp/magewire-fpc](https://github.com/magewirephp/magewire-fpc)

# Goal

Allow Magewire components to live behind Magento FPC while preserving
request-free warm browser-cache restoration and using Magewire lazy loading as
the safe cold-cache fallback.

# Acceptance

- The Magento page response contains a visitor-neutral Magewire placeholder.
- A valid warm browser-cache hit restores an interactive component with zero
  Magewire requests.
- A missing, expired, incompatible, corrupt, or unavailable cache entry invokes
  the existing lazy `__lazyLoad` lifecycle.
- A successful lazy response and later successful component updates refresh the
  browser cache.
- Cache entries are scoped and invalidated so they cannot cross incompatible
  sessions, stores, pages, components, or deployments.
- Plain Magewire lazy loading remains unchanged.

# Non-goals for the first slice

- Background stale-while-revalidate.
- Offline support.
- Caching Magewire POST responses.
- General hole punching for non-Magewire blocks.
- A new server renderer inside this package.

# Tasks

- [x] Create the feature branch from clean `main`
- [x] Inspect the FPC scaffold and Magewire 3.4 extension points
- [x] Import and adapt PR #210's browser storage behind package-owned assets
- [x] Coordinate cache lookup before automatic lazy activation
- [x] Add enforced TTL, version, context, and invalidation checks
- [x] Persist successful lazy, root interaction, and nested interaction morphs
- [x] Add package configuration and frontend asset registration
- [x] Add focused browser/unit coverage for hit, miss, expiry, corruption, and
  zero-request behavior
- [x] Run formatting and focused tests
- [x] Review the diff for duplication and security boundaries
- [x] Prepare the pull request

# Decisions

## ✅ Cache-first hit, lazy fallback

Browser storage resolves before Magewire's automatic lazy request. Valid hits
restore locally; all other outcomes delegate to `__lazyLoad`.

## ✅ Explicit cache opt-in

Cache-first behavior remains distinct from plain `#[Lazy]`, because it accepts
bounded staleness to avoid a request. The first slice retains PR #210's
`wire-cache` layout argument unless repository integration proves it unsuitable.

## ✅ Magewire 3.4 minimum

The package will require Magewire `^3.4` because lazy loading is the cold-cache
fallback.

## ✅ Stable cache identity with signed validation metadata

The stable browser key is scoped by origin, signed store code, path and query,
and the explicit placement key. Cache schema, Magento's static deployment
version, component ID/name, TTL, age, and `private_content_version` are
validation metadata. A changed deployment or FPC component ID therefore
invalidates and overwrites the stable entry instead of leaving an orphan.
`mage-cache-sessid` is treated only as Magento's boolean private-content
invalidation marker, never as a session identifier.

## ✅ Retain Magewire's lazy render lifecycle

The package does not intercept Magento's PHP template engine. Magewire's normal
lazy render pass is retained so template-collected initialization behavior is
not removed. The feature only disables Magento's separate block HTML cache,
which otherwise stores the pre-placeholder template output before Magewire's
after-render lifecycle runs. No Magewire core change is required.

# Change log

- 2026-08-20: Feature workspace created on `feat/cache-first-fpc` after the
  cache-first hybrid architecture was accepted.
- 2026-08-20: Implemented the signed cache-first feature, IndexedDB/localStorage
  store, lazy miss fallback, context/TTL validation, and root/nested persistence.
- 2026-08-20: Proved a local Magento FPC `MISS` to `HIT` cycle with byte-identical
  signed lazy-placeholder responses, then restored the temporary module bridge,
  generated static asset, Magento config, environment, and disabled FPC state.
- 2026-08-20: Committed and pushed the implementation with its README, then
  opened draft pull request #1 for review.
