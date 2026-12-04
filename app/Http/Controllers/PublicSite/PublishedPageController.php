<?php

namespace App\Http\Controllers\PublicSite;

use App\Enums\Entitlement;
use App\Forms\Captcha\CaptchaVerifier;
use App\Forms\SiteSecurityPolicy;
use App\Http\Controllers\Controller;
use App\Http\Middleware\ResolvePublicSite;
use App\Publishing\Runtime\PublicBasePath;
use App\Publishing\Runtime\PublicContentSecurityPolicy;
use App\Publishing\Runtime\PublicSiteResolver;
use App\Publishing\Runtime\PublishedPages;
use App\Support\WorkspaceEntitlements;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves a published Page: the stored publish-time HTML inside a small shell with its hydration
 * payload (ADR-006 §2). Only the active Published Version is read; no Draft, no Node.
 */
class PublishedPageController extends Controller
{
    private const JSON_FLAGS = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR;

    public function __invoke(Request $request, PublishedPages $pages, CaptchaVerifier $captcha, WorkspaceEntitlements $entitlements, PublicContentSecurityPolicy $csp, ?string $path = null): Response
    {
        $site = ResolvePublicSite::site($request);
        $version = $pages->activeVersion($site);
        $path = trim((string) $path, '/');
        $artifact = $version === null ? null : $pages->find($site, $version, $path);

        if ($artifact === null) {
            $target = $version === null || $path === '' ? null : $pages->redirect($site, $version, $path);

            if ($target !== null) {
                $query = $request->getQueryString();

                return redirect()->to(ResolvePublicSite::basePath($request).'/'.$target.($query === null ? '' : "?{$query}"), 301);
            }

            return ResolvePublicSite::notFound();
        }

        // CAPTCHA is a live security setting: the widget follows what the server enforces now.
        $widget = SiteSecurityPolicy::forSite($site)->captchaRequired && $captcha->isConfigured() ? $captcha->widget() : null;

        $branding = ! $entitlements->allows($site->workspace, Entitlement::RemoveBranding);
        $base = ResolvePublicSite::basePath($request);
        $metrica = $pages->metrica($site, $version);
        $payload = json_decode(PublicBasePath::applyForSite($artifact['payload'], $base, $site), false, 512, JSON_THROW_ON_ERROR);
        $nativeStylesheet = $pages->nativeStylesheet($site, $version);
        $seo = $artifact['seo'];
        $description = is_string($seo['description'] ?? null) && $seo['description'] !== '' ? $seo['description'] : null;

        return response()->view('published.page', [
            'title' => is_string($seo['title'] ?? null) ? $seo['title'] : $artifact['title'],
            'description' => $description,
            'canonical' => PublicSiteResolver::primaryUrl($site, $artifact['path']),
            'robots' => ($seo['indexable'] ?? true) === true ? 'index, follow' : 'noindex, follow',
            'siteName' => is_object($payload) && is_object($payload->site ?? null) && is_string($payload->site->name ?? null) ? $payload->site->name : null,
            'html' => PublicBasePath::applyForSite($artifact['html'], $base, $site),
            'nativeStylesheet' => $nativeStylesheet === null ? null : $base.$nativeStylesheet,
            // Live entitlement, outside the stored HTML: upgrading or downgrading needs no republish.
            'branding' => $branding,
            'data' => json_encode(
                ['payload' => $payload, 'captcha' => $widget, 'branding' => $branding, 'analytics' => ['metrica' => $metrica['counter_id'] ?? null]],
                self::JSON_FLAGS,
            ),
            'metricaCounter' => $metrica['counter_id'] ?? null,
            'metricaOptions' => $metrica === null ? null : json_encode([
                'clickmap' => $metrica['clickmap'],
                'trackLinks' => $metrica['track_links'],
                'accurateTrackBounce' => $metrica['accurate_track_bounce'],
                'webvisor' => $metrica['webvisor'],
            ], self::JSON_FLAGS),
        ])->header('Content-Security-Policy', $csp->header(
            $metrica !== null,
            is_array($widget) && $widget['provider'] === 'yandex',
        ));
    }

    public function missing(): Response
    {
        return ResolvePublicSite::notFound();
    }
}
