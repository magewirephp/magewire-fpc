<?php

/**
 * Copyright © Magewire PHP. All rights reserved.
 *
 * See LICENSE for license details.
 */

declare(strict_types=1);

namespace Magewirephp\MagewireFpc\Features\SupportMagewireFpc;

use Magento\Framework\App\View\Deployment\Version as DeploymentVersion;
use Magento\Framework\View\Element\AbstractBlock;
use Magento\Store\Model\StoreManagerInterface;
use Magewirephp\Magewire\ComponentHook;
use Magewirephp\Magewire\Mechanisms\HandleComponents\ComponentContext;

final class SupportMagewireFpc extends ComponentHook
{
    public const MEMO_KEY = 'magewireFpc';
    public const STORE_KEY = 'magewireFpc';
    public const CACHE_VERSION = 1;
    public const DEFAULT_TTL_SECONDS = 300;
    public const MAX_TTL_SECONDS = 86400;

    public function __construct(
        private readonly StoreManagerInterface $storeManager,
        private readonly DeploymentVersion $deploymentVersion
    ) {
    }

    /**
     * Cache-first components use Magewire lazy loading only when no valid
     * browser entry is available.
     */
    public function mount(array $params = []): void
    {
        $block = $this->component()->magewireBlock();

        if (! $block instanceof AbstractBlock) {
            return;
        }

        $configuration = $this->configurationFromBlock($block);

        if ($configuration === null) {
            return;
        }

        $this->disableBlockHtmlCache();
        $this->storeSet(self::STORE_KEY, $configuration);

        // SupportLazyLoading runs immediately after this feature. Force the
        // cache-miss fallback to on-load so consumers only configure one API.
        $this->component()
            ->magewireResolver()
            ->arguments()
            ->forGroup('component')
            ->set('lazy', 'on-load', true);
    }

    public function hydrate(array $memo): void
    {
        $configuration = $this->normalizeConfiguration($memo[self::MEMO_KEY] ?? null);

        if ($configuration !== null) {
            $this->disableBlockHtmlCache();
            $this->storeSet(self::STORE_KEY, $configuration);
        }
    }

    public function dehydrate(ComponentContext $context): void
    {
        $configuration = $this->storeGet(self::STORE_KEY);

        if (is_array($configuration)) {
            $context->addMemo(self::MEMO_KEY, $configuration);
        }
    }

    private function configurationFromBlock(AbstractBlock $block): array|null
    {
        $cacheKey = $block->getData('wire-cache');

        if (in_array($cacheKey, [false, 'false', '0', 0, '', null], true)) {
            return null;
        }

        if (in_array($cacheKey, [true, 'true', '1', 1], true)) {
            $cacheKey = $block->getNameInLayout();
        }

        if (! is_scalar($cacheKey) || trim((string) $cacheKey) === '') {
            return null;
        }

        $ttl = $block->getData('wire-cache-ttl');
        $ttl = is_numeric($ttl) ? (int) $ttl : self::DEFAULT_TTL_SECONDS;
        $ttl = min(max($ttl, 1), self::MAX_TTL_SECONDS);

        return [
            'v' => self::CACHE_VERSION,
            'key' => trim((string) $cacheKey),
            'store' => $this->storeManager->getStore()->getCode(),
            'deployment' => (string) $this->deploymentVersion->getValue(),
            'ttl' => $ttl,
        ];
    }

    private function normalizeConfiguration(mixed $configuration): array|null
    {
        if (! is_array($configuration)
            || ($configuration['v'] ?? null) !== self::CACHE_VERSION
            || ! is_string($configuration['key'] ?? null)
            || trim($configuration['key']) === ''
            || ! is_string($configuration['store'] ?? null)
            || $configuration['store'] !== $this->storeManager->getStore()->getCode()
            || ! is_string($configuration['deployment'] ?? null)
            || $configuration['deployment'] !== (string) $this->deploymentVersion->getValue()
            || ! is_numeric($configuration['ttl'] ?? null)
        ) {
            return null;
        }

        return [
            'v' => self::CACHE_VERSION,
            'key' => trim($configuration['key']),
            'store' => $configuration['store'],
            'deployment' => $configuration['deployment'],
            'ttl' => min(max((int) $configuration['ttl'], 1), self::MAX_TTL_SECONDS),
        ];
    }

    private function disableBlockHtmlCache(): void
    {
        $this->component()->magewireBlock()?->setData('cache_lifetime', false);
    }
}
