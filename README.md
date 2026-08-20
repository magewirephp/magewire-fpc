# Magewire FPC

Full page cache compatibility for [Magewire V3](https://github.com/magewirephp/magewire).

## Requirements

- PHP 8.2 or newer
- Magento 2.x
- `magewirephp/magewire` ^3.4

## Installation

Install the package with Composer:

```shell
composer require magewirephp/magewire-fpc
```

Enable the module and run Magento's setup upgrade:

```shell
bin/magento module:enable Magewirephp_MagewireFpc
bin/magento setup:upgrade
```

For production installations, recompile dependency injection and deploy static
content as required by your deployment process.

The module sequences after `Magewirephp_Magewire`, so Magento handles its load
order automatically.

## Cache-first components

Opt a Magewire block into cache-first FPC behavior with a stable placement key:

```xml
<arguments>
    <argument name="wire-cache" xsi:type="string">customer-greeting</argument>
    <argument name="wire-cache-ttl" xsi:type="number">300</argument>
</arguments>
```

`wire-cache="true"` uses the block's layout name as the key. The TTL is in
seconds, defaults to 300, and is capped at 86400 seconds. A custom placement key
must be unique among cache-first blocks on the same URL.

The initial Magento response contains the component's Magewire lazy placeholder.
The browser then:

1. restores a valid IndexedDB entry without a Magewire request; or
2. invokes Magewire's lazy `on-load` request when the entry is missing, expired,
   incompatible, corrupt, or unavailable.

Successful lazy loads and later updates to the component or one of its nested
Magewire children refresh the browser entry.

Cache identity includes the current path and query string, the signed Magento
store code, and the configured placement key. The FPC-provided component ID and
name, cache schema, and Magento static deployment version are validation
metadata, so changed FPC snapshots or deployments are rejected and overwrite
the same stable storage key. Magento's private-content version is also
validation metadata, preventing a new storage key per POST.
Magento's separate block HTML cache is disabled for these components so an
initial placeholder render cannot cache discarded template output.

Magewire's normal lazy render pass is otherwise retained, including template
initialization effects such as component scripts.

The component's `placeholder()` output and initial public properties must be
safe for Magento's shared FPC response. Cache-first restoration deliberately
accepts bounded stale state until the TTL expires or Magento private content is
invalidated. Use regular Magewire lazy loading instead when every page view must
fetch current server state.

## Documentation

See the [Magewire documentation](https://docs.magewirephp.nl/).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Code of Conduct

Review and abide by the
[Code of Conduct](https://github.com/magewirephp/magewire/blob/main/CODE_OF_CONDUCT.md).

## Security Vulnerabilities

Do not report security issues publicly. Email `magewirephp@wpoortman.nl`
privately and see [SECURITY.md](SECURITY.md).

## License

Copyright © [Willem Poortman](https://github.com/wpoortman)

Magewire FPC is open-source software licensed under the [MIT license](LICENSE).
