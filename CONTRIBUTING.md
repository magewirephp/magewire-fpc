# Contributing to Magewire FPC

Thanks for your interest in contributing. This is a companion module for
[Magewire](https://github.com/magewirephp/magewire).

## Code of Conduct

By participating, you agree to the
[Code of Conduct](https://github.com/magewirephp/magewire/blob/main/CODE_OF_CONDUCT.md).

## Ways to Contribute

- Report bugs and request features through
  [GitHub Discussions](https://github.com/magewirephp/magewire-fpc/discussions).
- Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
- Submit focused code changes through pull requests.

## Requirements

- PHP 8.2 or newer
- Composer 2
- Node.js 18 or newer for the dependency-free browser cache tests
- A working Magento 2 installation with Magewire 3

## Getting Started

```shell
git clone https://github.com/magewirephp/magewire-fpc.git
cd magewire-fpc
composer install
```

Install the checkout in a Magento project through a Composer path repository:

```json
{
  "repositories": [
    {
      "type": "path",
      "url": "/path/to/magewire-fpc"
    }
  ],
  "require": {
    "magewirephp/magewire-fpc": "*"
  }
}
```

Run the focused browser cache tests with:

```shell
npm test
```

## Commit Messages

Use [Conventional Commits](https://www.conventionalcommits.org/) in the form
`<type>(<scope>): <subject>`. Common types are `feat`, `fix`, `chore`, `docs`,
`refactor`, and `test`.

Release Please uses these messages to select the next version and update the
changelog.

## Pull Requests

1. Fork the repository and branch from `main`.
2. Keep each pull request focused on one concern.
3. Explain why the change is needed and how it was verified.
4. Verify behavioral changes in a Magento installation with full page cache enabled.

## Releases

Releases are automated with
[Release Please](https://github.com/googleapis/release-please). Conventional
commits merged into `main` are collected into a release pull request. Merging
that pull request creates the corresponding GitHub release and tag.

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](LICENSE).
