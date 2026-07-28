# Magewire FPC

[![Latest Stable Version](http://poser.pugx.org/magewirephp/magewire-fpc/v)](https://packagist.org/packages/magewirephp/magewire-fpc)
[![Total Downloads](http://poser.pugx.org/magewirephp/magewire-fpc/downloads)](https://packagist.org/packages/magewirephp/magewire-fpc)
[![License](http://poser.pugx.org/magewirephp/magewire-fpc/license)](https://packagist.org/packages/magewirephp/magewire-fpc)

Full page cache compatibility for [Magewire V3](https://github.com/magewirephp/magewire).

## Requirements

- PHP 8.2 or newer
- Magento 2.x
- `magewirephp/magewire` ^3.0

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
