<?php

namespace App\Http\Controllers;

use App\Automotive\SectionCatalog;
use App\Automotive\StockBindings;
use App\Automotive\VehicleBindings;
use App\Blocks\SiteComponents;
use App\Enums\Entitlement;
use App\Forms\Captcha\CaptchaVerifier;
use App\Forms\SiteSecurityPolicy;
use App\Models\BlockInstance;
use App\Models\Page;
use App\Models\Site;
use App\Models\SiteAsset;
use App\Models\SiteComponent;
use App\Popups\FloatingLauncher;
use App\Popups\PopupRuntime;
use App\Support\DesignerScope;
use App\Support\SiteDesignTokens;
use App\Support\WorkspaceEntitlements;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticated preview of the current draft. It renders draft state only and never creates
 * or changes Published output.
 */
class SitePreviewController extends Controller
{
    public function __invoke(Request $request, Site $site, DesignerScope $scope, VehicleBindings $vehicleBindings, StockBindings $stockBindings, PopupRuntime $popups, CaptchaVerifier $captcha, SectionCatalog $sections, SiteComponents $components, WorkspaceEntitlements $entitlements): Response
    {
        $response = $this->page($request, $site, $scope, $vehicleBindings, $stockBindings, $popups, $captcha, $sections, $components, $entitlements)->toResponse($request);
        $response->headers->set('X-Robots-Tag', 'noindex, nofollow');

        return $response;
    }

    private function page(Request $request, Site $site, DesignerScope $scope, VehicleBindings $vehicleBindings, StockBindings $stockBindings, PopupRuntime $popups, CaptchaVerifier $captcha, SectionCatalog $sections, SiteComponents $components, WorkspaceEntitlements $entitlements): InertiaResponse
    {
        $scope->site($site);
        Gate::authorize('preview', $site);

        $pages = $site->pages()->orderBy('sort_order')->orderBy('id')->get();
        $catalog = $sections->props($site);
        $context = null;

        if ($request->filled('path')) {
            $resolved = $sections->resolvePath($site, explode('/', trim($request->string('path')->toString(), '/')));
            abort_if($resolved === null, 404);
            $catalog = $resolved['catalog'];
            $page = $pages->firstWhere('public_id', $catalog['pages'][$resolved['role']->value] ?? null);
            $context = $resolved['context'];
        } else {
            $page = $request->filled('page')
                ? $pages->firstWhere('public_id', $request->string('page')->toString())
                : $pages->firstWhere('is_home', true);
        }

        abort_if($page === null, 404);

        if ($context === null && $page->isSectionPage()) {
            $catalog = $sections->propsForPage($site, $page) ?? $catalog;
            if ($catalog !== null) {
                $context = SectionCatalog::sampleContext($page, $catalog, $request->string('sample')->toString() ?: null);
            }
        }

        return Inertia::render('sites/preview', [
            'site' => ['public_id' => $site->public_id, 'name' => $site->name],
            'page' => ['public_id' => $page->public_id, 'title' => $page->title],
            'pages' => $pages
                ->map(fn (Page $sitePage): array => ['public_id' => $sitePage->public_id, 'title' => $sitePage->title])
                ->values()
                ->all(),
            'catalog' => $catalog,
            'pageContext' => $context,
            'design' => SiteDesignTokens::resolve($site->design_tokens),
            'blocks' => $components->forPage($page, includeHidden: false)
                ->map(fn (BlockInstance|SiteComponent $block): array => [
                    'public_id' => $block->public_id,
                    'slug' => $block->version->definition->slug,
                    'name' => $block->version->definition->name,
                    'sandbox' => $block->version->previewSource(),
                    'state' => (object) $block->state_json,
                ])
                ->values()
                ->all(),
            'assets' => $site->assets()
                ->get()
                ->map(fn (SiteAsset $asset): array => [
                    'public_id' => $asset->public_id,
                    'url' => route('sites.assets.show', [$site, $asset], false),
                ])
                ->values()
                ->all(),
            'vehicles' => [
                ...$vehicleBindings->forSite($site),
                ...$stockBindings->forEnabledSections($site)['vehicles'],
            ],
            'popups' => $popups->forSite($site),
            'launcher' => FloatingLauncher::present($site),
            'captcha' => SiteSecurityPolicy::forSite($site)->captchaRequired && $captcha->isConfigured() ? $captcha->widget() : null,
            'branding' => ! $entitlements->allows($site->workspace, Entitlement::RemoveBranding),
        ]);
    }
}
