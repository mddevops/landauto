<?php

namespace App\Publishing\Runtime;

use App\Models\Site;

/**
 * Publish-time HTML and hydration payloads are rendered once but served on two kinds of address
 * (D-127): `{public_domain}/{number}/…` and the root of a custom domain. Every Site-relative URL
 * in a stored artifact starts with this token; the public runtime replaces it with the base path
 * of the address that serves the request. The token needs no escaping in HTML or JSON.
 *
 * Absolute Landflow-address URLs (legacy open_url actions) are rewritten to the same base path so
 * a custom primary never exposes my.* / {number} links to visitors.
 */
final class PublicBasePath
{
    public const TOKEN = '__landflow_base__';

    public static function prefix(string $path): string
    {
        return self::TOKEN.$path;
    }

    public static function apply(string $content, string $basePath): string
    {
        return str_replace(self::TOKEN, $basePath, $content);
    }

    /**
     * Apply the base-path token, then rewrite absolute Landflow-address origins to that base.
     * Hydration JSON often stores solidus as `\/`, so both plain and escaped origins are rewritten.
     * Publish-time HTML may still carry `target="_blank"` from when those URLs were absolute;
     * strip it so visitors stay in the same tab.
     */
    public static function applyForSite(string $content, string $basePath, Site $site): string
    {
        $content = self::apply($content, $basePath);
        $origin = rtrim(PublicSiteResolver::url($site, ''), '/');

        if ($origin !== '') {
            $content = str_replace($origin, $basePath, $content);
            $content = str_replace(
                str_replace('/', '\\/', $origin),
                str_replace('/', '\\/', $basePath),
                $content,
            );
        }

        return self::sameTabAnchors($content);
    }

    /**
     * Drop new-tab attributes from anchors in stored publish HTML.
     */
    private static function sameTabAnchors(string $content): string
    {
        if (! str_contains($content, '_blank')) {
            return $content;
        }

        $rewritten = preg_replace_callback(
            '/<a\b[^>]*>/i',
            static function (array $match): string {
                $tag = preg_replace('/\s+target=(["\'])_blank\1/i', '', $match[0]) ?? $match[0];

                return preg_replace('/\s+rel=(["\'])noopener noreferrer\1/i', '', $tag) ?? $tag;
            },
            $content,
        );

        return is_string($rewritten) ? $rewritten : $content;
    }
}
