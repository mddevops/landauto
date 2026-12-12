<?php

use App\Enums\DeveloperPermission;
use App\Enums\PlatformPermission;
use App\Http\Controllers\Auth\YandexOAuthController;
use App\Http\Controllers\BlockPreviewController;
use App\Http\Controllers\CatalogImageController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Developer\DeveloperBlockController;
use App\Http\Controllers\Developer\DeveloperDashboardController;
use App\Http\Controllers\Developer\DeveloperMarketplaceController;
use App\Http\Controllers\Developer\DeveloperTemplateController;
use App\Http\Controllers\Domains\SiteDomainController;
use App\Http\Controllers\Forms\FormFieldController;
use App\Http\Controllers\Forms\FormRouteController;
use App\Http\Controllers\Forms\PreviewSubmissionController;
use App\Http\Controllers\Forms\SiteBlacklistController;
use App\Http\Controllers\Forms\SiteFormController;
use App\Http\Controllers\Forms\SiteFormSecurityController;
use App\Http\Controllers\Forms\SiteSubmissionController;
use App\Http\Controllers\Integrations\IntegrationProfileController;
use App\Http\Controllers\Integrations\IntegrationTestConnectionController;
use App\Http\Controllers\Integrations\SiteAnalyticsController;
use App\Http\Controllers\Integrations\SiteIntegrationController;
use App\Http\Controllers\Integrations\SubmissionDeliveryController;
use App\Http\Controllers\PageBlockController;
use App\Http\Controllers\PageSeoController;
use App\Http\Controllers\Platform\CatalogAccessMatrixController;
use App\Http\Controllers\Platform\CatalogBrowserController;
use App\Http\Controllers\Platform\CatalogLicenseController;
use App\Http\Controllers\Platform\DeveloperProfileController;
use App\Http\Controllers\Platform\PlatformAccessController;
use App\Http\Controllers\Platform\PlatformBlockController;
use App\Http\Controllers\Platform\PlatformBlockGroupController;
use App\Http\Controllers\Platform\PlatformMarketplaceController;
use App\Http\Controllers\Platform\PlatformSettingsController;
use App\Http\Controllers\Platform\PlatformTemplateController;
use App\Http\Controllers\Platform\PlatformUsersController;
use App\Http\Controllers\Platform\SeriesGalleryController;
use App\Http\Controllers\Platform\SeriesMediaController;
use App\Http\Controllers\Platform\SeriesMediaImageController;
use App\Http\Controllers\Popups\SitePopupController;
use App\Http\Controllers\Popups\SitePopupMediaController;
use App\Http\Controllers\SiteAssetController;
use App\Http\Controllers\SiteController;
use App\Http\Controllers\SiteDesignController;
use App\Http\Controllers\SiteDesignerController;
use App\Http\Controllers\SitePageController;
use App\Http\Controllers\SitePreviewController;
use App\Http\Controllers\SitePublishingController;
use App\Http\Controllers\SiteSectionController;
use App\Http\Controllers\SiteSeoController;
use App\Http\Controllers\SiteVersionRestoreController;
use App\Http\Controllers\Stock\StockCatalogSelectionController;
use App\Http\Controllers\Stock\StockPhotoController;
use App\Http\Controllers\Stock\StockVehicleController;
use App\Http\Controllers\Studio\TemplateBlockController;
use App\Http\Controllers\Studio\TemplateController;
use App\Http\Controllers\Studio\TemplateDesignerController;
use App\Http\Controllers\Studio\TemplatePageController;
use App\Http\Controllers\Team\InvitationAcceptanceController;
use App\Http\Controllers\Team\WorkspaceInvitationController;
use App\Http\Controllers\Team\WorkspaceMemberController;
use App\Http\Controllers\Team\WorkspaceTeamController;
use App\Http\Controllers\Vehicles\SiteOfferController;
use App\Http\Controllers\Vehicles\SiteStockListingController;
use App\Http\Controllers\Vehicles\SiteVehicleController;
use App\Http\Controllers\Vehicles\SiteVehicleImportController;
use App\Http\Controllers\Vehicles\VehicleCollectionController;
use App\Http\Controllers\Vehicles\VehiclePhotoController;
use App\Http\Controllers\Vehicles\WorkspaceVehicleController;
use App\Http\Controllers\WorkspaceAssetController;
use App\Http\Controllers\WorkspaceContextController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceSettingsController;
use App\Http\Middleware\EnsureActiveDeveloperProfile;
use App\Http\Middleware\EnsureDeveloperPermission;
use App\Http\Middleware\EnsurePlatformPermission;
use App\Http\Middleware\EnsureSiteAccess;
use App\Http\Middleware\RequireWorkspaceContext;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

// Not a static file in public/: the web server would serve it on published hosts as well.
Route::get('robots.txt', fn () => response("User-agent: *\nDisallow:\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']))
    ->withoutMiddleware('web')
    ->name('robots');

Route::middleware(['guest', 'throttle:yandex-oauth'])->group(function () {
    Route::get('auth/yandex/redirect', [YandexOAuthController::class, 'redirect'])
        ->name('auth.yandex.redirect');
    Route::get('auth/yandex/callback', [YandexOAuthController::class, 'callback'])
        ->name('auth.yandex.callback');
});

Route::middleware('throttle:30,1')->group(function () {
    Route::get('invitations/{token}', [InvitationAcceptanceController::class, 'show'])
        ->where('token', '[A-Za-z0-9]{1,128}')
        ->name('invitations.show');
    Route::get('invitation', [InvitationAcceptanceController::class, 'pending'])->name('invitations.pending');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('invitation/accept', [InvitationAcceptanceController::class, 'accept'])
        ->middleware('throttle:10,1')
        ->name('invitations.accept');

    Route::get('dashboard', DashboardController::class)
        ->middleware(RequireWorkspaceContext::class)
        ->name('dashboard');

    Route::post('workspaces/{workspace}/switch', [WorkspaceContextController::class, 'update'])
        ->whereUlid('workspace')
        ->name('workspace.switch');

    Route::get('workspaces/create', [WorkspaceController::class, 'create'])->name('workspaces.create');
    Route::post('workspaces', [WorkspaceController::class, 'store'])
        ->middleware('throttle:10,1')
        ->name('workspaces.store');

    Route::middleware(RequireWorkspaceContext::class)->group(function () {
        Route::get('workspace/settings', [WorkspaceSettingsController::class, 'edit'])->name('workspace.settings.edit');
        Route::patch('workspace/settings', [WorkspaceSettingsController::class, 'update'])->name('workspace.settings.update');

        Route::prefix('workspace/stock')->name('workspace.stock.')->group(function () {
            Route::get('/', [StockVehicleController::class, 'index'])->name('index');
            Route::get('create-new', [StockVehicleController::class, 'createNew'])->name('create_new');
            Route::get('create-used', [StockVehicleController::class, 'createUsed'])->name('create_used');
            Route::post('/', [StockVehicleController::class, 'store'])->middleware('throttle:30,1')->name('store');

            Route::prefix('catalog')->name('catalog.')->middleware('throttle:120,1')->group(function () {
                Route::get('marks', [StockCatalogSelectionController::class, 'marks'])->name('marks');
                Route::get('models', [StockCatalogSelectionController::class, 'models'])->name('models');
                Route::get('years', [StockCatalogSelectionController::class, 'years'])->name('years');
                Route::get('bodies', [StockCatalogSelectionController::class, 'bodies'])->name('bodies');
                Route::get('series', [StockCatalogSelectionController::class, 'series'])->name('series');
                Route::get('equipment', [StockCatalogSelectionController::class, 'equipment'])->name('equipment');
                Route::get('options', [StockCatalogSelectionController::class, 'options'])->name('options');
                Route::get('colors', [StockCatalogSelectionController::class, 'colors'])->name('colors');
            });

            Route::get('{vehicle}', [StockVehicleController::class, 'show'])->whereUlid('vehicle')->name('show');
            Route::patch('{vehicle}', [StockVehicleController::class, 'update'])->whereUlid('vehicle')->middleware('throttle:60,1')->name('update');
            Route::post('{vehicle}/archive', [StockVehicleController::class, 'archive'])->whereUlid('vehicle')->middleware('throttle:30,1')->name('archive');
            Route::post('{vehicle}/restore', [StockVehicleController::class, 'restore'])->whereUlid('vehicle')->middleware('throttle:30,1')->name('restore');
            Route::post('{vehicle}/photos', [StockPhotoController::class, 'store'])->whereUlid('vehicle')->middleware('throttle:60,1')->name('photos.store');
            Route::put('{vehicle}/photos', [StockPhotoController::class, 'reorder'])->whereUlid('vehicle')->middleware('throttle:60,1')->name('photos.reorder');
            Route::delete('{vehicle}/photos/{photo}', [StockPhotoController::class, 'destroy'])->whereUlid(['vehicle', 'photo'])->name('photos.destroy');
        });

        Route::prefix('workspace/vehicles')->name('workspace.vehicles.')->group(function () {
            Route::get('/', [WorkspaceVehicleController::class, 'index'])->name('index');
            Route::get('create', [WorkspaceVehicleController::class, 'create'])->name('create');
            Route::post('/', [WorkspaceVehicleController::class, 'store'])->middleware('throttle:30,1')->name('store');
            Route::post('bulk', [WorkspaceVehicleController::class, 'bulk'])->middleware('throttle:30,1')->name('bulk');
            Route::post('collections', [VehicleCollectionController::class, 'store'])->name('collections.store');
            Route::patch('collections/{collection}', [VehicleCollectionController::class, 'update'])->whereUlid('collection')->name('collections.update');
            Route::delete('collections/{collection}', [VehicleCollectionController::class, 'destroy'])->whereUlid('collection')->name('collections.destroy');
            Route::get('{vehicle}/reference', [WorkspaceVehicleController::class, 'reference'])->whereUlid('vehicle')->name('reference');
            Route::get('{vehicle}', [WorkspaceVehicleController::class, 'show'])->whereUlid('vehicle')->name('show');
            Route::patch('{vehicle}', [WorkspaceVehicleController::class, 'update'])->whereUlid('vehicle')->name('update');
            Route::put('{vehicle}/offers', [WorkspaceVehicleController::class, 'offers'])->whereUlid('vehicle')->name('offers');
            Route::put('{vehicle}/collections', [WorkspaceVehicleController::class, 'collections'])->whereUlid('vehicle')->name('collections');
            Route::delete('{vehicle}', [WorkspaceVehicleController::class, 'destroy'])->whereUlid('vehicle')->name('destroy');
            Route::post('{vehicle}/sites', [WorkspaceVehicleController::class, 'copyToSite'])->whereUlid('vehicle')->name('copy');

            Route::post('{vehicle}/photos', [VehiclePhotoController::class, 'catalogUpload'])->whereUlid('vehicle')->middleware('throttle:60,1')->name('photos.store');
            Route::post('{vehicle}/photos/library', [VehiclePhotoController::class, 'catalogLibrary'])->whereUlid('vehicle')->middleware('throttle:30,1')->name('photos.library');
            Route::delete('{vehicle}/photos/{photo}', [VehiclePhotoController::class, 'catalogDestroy'])->whereUlid(['vehicle', 'photo'])->name('photos.destroy');
            Route::put('{vehicle}/angle', [VehiclePhotoController::class, 'catalogAngle'])->whereUlid('vehicle')->name('angle');
            Route::post('{vehicle}/colors', [VehiclePhotoController::class, 'catalogColor'])->whereUlid('vehicle')->name('colors.store');
            Route::patch('{vehicle}/colors/{color}', [VehiclePhotoController::class, 'catalogUpdateColor'])->whereUlid(['vehicle', 'color'])->name('colors.update');
            Route::delete('{vehicle}/colors/{color}', [VehiclePhotoController::class, 'catalogDestroyColor'])->whereUlid(['vehicle', 'color'])->name('colors.destroy');
        });

        Route::get('vehicle-photos/{photo:public_id}', [VehiclePhotoController::class, 'show'])->whereUlid('photo')->name('vehicle-photos.show');

        Route::prefix('workspace/assets')->name('workspace.assets.')->group(function () {
            Route::get('/', [WorkspaceAssetController::class, 'index'])->name('index');
            Route::post('/', [WorkspaceAssetController::class, 'store'])->middleware('throttle:60,1')->name('store');
            Route::get('{asset}', [WorkspaceAssetController::class, 'show'])->whereUlid('asset')->name('show');
            Route::delete('{asset}', [WorkspaceAssetController::class, 'destroy'])->whereUlid('asset')->name('destroy');
            Route::post('{asset}/sites', [WorkspaceAssetController::class, 'copyToSite'])->whereUlid('asset')->middleware('throttle:60,1')->name('copy');
        });

        Route::prefix('workspace/team')->name('workspace.team.')->group(function () {
            Route::get('/', [WorkspaceTeamController::class, 'index'])->name('index');
            Route::post('invitations', [WorkspaceInvitationController::class, 'store'])
                ->middleware('throttle:20,1')
                ->name('invitations.store');
            Route::post('invitations/{invitation}/resend', [WorkspaceInvitationController::class, 'resend'])
                ->whereUlid('invitation')
                ->middleware('throttle:20,1')
                ->name('invitations.resend');
            Route::delete('invitations/{invitation}', [WorkspaceInvitationController::class, 'destroy'])
                ->whereUlid('invitation')
                ->name('invitations.destroy');
            Route::post('members/{member}/suspend', [WorkspaceMemberController::class, 'suspend'])
                ->whereUlid('member')
                ->name('members.suspend');
            Route::post('members/{member}/reactivate', [WorkspaceMemberController::class, 'reactivate'])
                ->whereUlid('member')
                ->name('members.reactivate');
            Route::put('members/{member}/role', [WorkspaceMemberController::class, 'updateRole'])
                ->whereUlid('member')
                ->name('members.role');
            Route::put('members/{member}/site-access', [WorkspaceMemberController::class, 'updateSiteAccess'])
                ->whereUlid('member')
                ->name('members.site-access');
            Route::delete('members/{member}', [WorkspaceMemberController::class, 'destroy'])
                ->whereUlid('member')
                ->name('members.destroy');
        });
    });

    Route::get('sites/create', [SiteController::class, 'create'])
        ->middleware(RequireWorkspaceContext::class)
        ->name('sites.create');

    Route::post('sites', [SiteController::class, 'store'])
        ->middleware(RequireWorkspaceContext::class)
        ->name('sites.store');

    Route::middleware(RequireWorkspaceContext::class)
        ->prefix('integrations')
        ->name('integrations.')
        ->group(function () {
            Route::get('/', [IntegrationProfileController::class, 'index'])->name('index');
            Route::post('/', [IntegrationProfileController::class, 'store'])->name('store');
            Route::patch('{profile}', [IntegrationProfileController::class, 'update'])->whereUlid('profile')->name('update');
            Route::delete('{profile}', [IntegrationProfileController::class, 'destroy'])->whereUlid('profile')->name('destroy');
            Route::post('{profile}/test', IntegrationTestConnectionController::class)->whereUlid('profile')->name('test');
        });

    Route::middleware([RequireWorkspaceContext::class, EnsureSiteAccess::class])
        ->prefix('sites/{site}')
        ->whereUlid(['site', 'page'])
        ->name('sites.')
        ->group(function () {
            Route::get('/', [SiteController::class, 'show'])->name('show');
            Route::patch('/', [SiteController::class, 'update'])->name('update');
            Route::get('designer', SiteDesignerController::class)->name('designer');
            Route::get('preview', SitePreviewController::class)->name('preview');
            Route::get('publishing', [SitePublishingController::class, 'show'])->name('publishing.show');
            Route::post('publishing', [SitePublishingController::class, 'store'])->middleware('throttle:10,1')->name('publishing.store');
            Route::get('domains', [SiteDomainController::class, 'index'])->name('domains.index');
            Route::post('domains', [SiteDomainController::class, 'store'])->middleware('throttle:20,1')->name('domains.store');
            Route::delete('domains/{domain}', [SiteDomainController::class, 'destroy'])->whereUlid('domain')->name('domains.destroy');
            Route::post('domains/{domain}/check', [SiteDomainController::class, 'check'])->whereUlid('domain')->middleware('throttle:domain-checks')->name('domains.check');
            Route::post('domains/{domain}/primary', [SiteDomainController::class, 'makePrimary'])->whereUlid('domain')->name('domains.primary');
            Route::delete('domains/primary', [SiteDomainController::class, 'resetPrimary'])->name('domains.reset-primary');
            Route::post('domains/{domain}/ssl', [SiteDomainController::class, 'provisionSsl'])->whereUlid('domain')->middleware('throttle:domain-ssl')->name('domains.ssl');
            Route::post('versions/{version}/restore', SiteVersionRestoreController::class)->whereUlid('version')->middleware('throttle:10,1')->name('versions.restore');
            Route::post('preview/forms/{form}/submissions', [PreviewSubmissionController::class, 'store'])
                ->whereUlid('form')
                ->middleware('throttle:form-submissions')
                ->name('preview.submissions.store');
            Route::patch('design', SiteDesignController::class)->name('design.update');
            Route::post('assets', [SiteAssetController::class, 'store'])->middleware('throttle:60,1')->name('assets.store');
            Route::get('assets/{asset}', [SiteAssetController::class, 'show'])->whereUlid('asset')->name('assets.show');

            Route::post('pages', [SitePageController::class, 'store'])->name('pages.store');
            Route::patch('pages/{page}', [SitePageController::class, 'update'])->name('pages.update');
            Route::delete('pages/{page}', [SitePageController::class, 'destroy'])->name('pages.destroy');
            Route::patch('pages/{page}/seo', [PageSeoController::class, 'update'])->name('pages.seo.update');
            Route::get('seo', SiteSeoController::class)->name('seo.index');
            Route::get('sections', [SiteSectionController::class, 'index'])->name('sections.index');
            Route::post('sections', [SiteSectionController::class, 'store'])->middleware('throttle:30,1')->name('sections.store');
            Route::patch('sections/{section}', [SiteSectionController::class, 'update'])->whereUlid('section')->middleware('throttle:30,1')->name('sections.update');
            Route::delete('sections/{section}', [SiteSectionController::class, 'destroy'])->whereUlid('section')->name('sections.destroy');

            Route::post('pages/{page}/blocks', [PageBlockController::class, 'store'])->name('blocks.store');
            Route::patch('blocks/{block}/state', [PageBlockController::class, 'state'])->whereUlid('block')->name('blocks.state');
            Route::post('blocks/{block}/move', [PageBlockController::class, 'move'])->whereUlid('block')->name('blocks.move');
            Route::post('blocks/{block}/duplicate', [PageBlockController::class, 'duplicate'])->whereUlid('block')->name('blocks.duplicate');
            Route::post('blocks/{block}/upgrade', [PageBlockController::class, 'upgrade'])->whereUlid('block')->name('blocks.upgrade');
            Route::patch('blocks/{block}/visibility', [PageBlockController::class, 'visibility'])->whereUlid('block')->name('blocks.visibility');
            Route::delete('blocks/{block}', [PageBlockController::class, 'destroy'])->whereUlid('block')->name('blocks.destroy');

            Route::get('forms', [SiteFormController::class, 'index'])->name('forms.index');
            Route::post('forms', [SiteFormController::class, 'store'])->name('forms.store');
            Route::get('forms/{form}', [SiteFormController::class, 'show'])->whereUlid('form')->name('forms.show');
            Route::patch('forms/{form}', [SiteFormController::class, 'update'])->whereUlid('form')->name('forms.update');
            Route::post('forms/{form}/fields', [FormFieldController::class, 'store'])->whereUlid('form')->name('forms.fields.store');
            Route::put('forms/{form}/fields/order', [FormFieldController::class, 'order'])->whereUlid('form')->name('forms.fields.order');
            Route::patch('forms/{form}/fields/{field}', [FormFieldController::class, 'update'])->whereUlid('form')->where('field', '[a-z][a-z0-9_]{0,39}')->name('forms.fields.update');
            Route::delete('forms/{form}/fields/{field}', [FormFieldController::class, 'destroy'])->whereUlid('form')->where('field', '[a-z][a-z0-9_]{0,39}')->name('forms.fields.destroy');
            Route::get('forms/{form}/routes', [FormRouteController::class, 'index'])->whereUlid('form')->name('forms.routes.index');
            Route::post('forms/{form}/routes', [FormRouteController::class, 'store'])->whereUlid('form')->name('forms.routes.store');
            Route::patch('forms/{form}/routes/{route}', [FormRouteController::class, 'update'])->whereUlid(['form', 'route'])->name('forms.routes.update');
            Route::delete('forms/{form}/routes/{route}', [FormRouteController::class, 'destroy'])->whereUlid(['form', 'route'])->name('forms.routes.destroy');

            Route::get('popups', [SitePopupController::class, 'index'])->name('popups.index');
            Route::post('popups', [SitePopupController::class, 'store'])->name('popups.store');
            Route::post('popup-media', [SitePopupMediaController::class, 'store'])->middleware('throttle:60,1')->name('popups.media.store');
            Route::get('popup-media/{media}', [SitePopupMediaController::class, 'show'])->whereUlid('media')->name('popups.media.show');
            Route::patch('popups-launcher', [SitePopupController::class, 'updateLauncher'])->name('popups.launcher');
            Route::patch('popups/{popup}', [SitePopupController::class, 'update'])->whereUlid('popup')->name('popups.update');
            Route::delete('popups/{popup}', [SitePopupController::class, 'destroy'])->whereUlid('popup')->name('popups.destroy');

            Route::get('submissions', [SiteSubmissionController::class, 'index'])->name('submissions.index');
            Route::get('deliveries', [SubmissionDeliveryController::class, 'index'])->name('deliveries.index');
            Route::post('deliveries/{delivery}/retry', [SubmissionDeliveryController::class, 'retry'])->whereUlid('delivery')->middleware('throttle:30,1')->name('deliveries.retry');
            Route::get('form-security', [SiteFormSecurityController::class, 'show'])->name('form-security.show');
            Route::put('form-security', [SiteFormSecurityController::class, 'update'])->name('form-security.update');
            Route::post('blacklist', [SiteBlacklistController::class, 'store'])->name('blacklist.store');
            Route::delete('blacklist/{entry}', [SiteBlacklistController::class, 'destroy'])->whereUlid('entry')->name('blacklist.destroy');

            Route::get('integrations', [SiteIntegrationController::class, 'index'])->name('integrations.index');
            Route::post('integrations', [SiteIntegrationController::class, 'store'])->name('integrations.store');
            Route::patch('integrations/{binding}', [SiteIntegrationController::class, 'update'])->whereUlid('binding')->name('integrations.update');
            Route::delete('integrations/{binding}', [SiteIntegrationController::class, 'destroy'])->whereUlid('binding')->name('integrations.destroy');
            Route::put('analytics', [SiteAnalyticsController::class, 'update'])->name('analytics.update');

            Route::get('stock', [SiteStockListingController::class, 'index'])->name('stock.index');
            Route::get('stock/create', [SiteStockListingController::class, 'create'])->name('stock.create');
            Route::post('stock', [SiteStockListingController::class, 'store'])->middleware('throttle:30,1')->name('stock.store');
            Route::get('stock/{listing}', [SiteStockListingController::class, 'show'])->whereUlid('listing')->name('stock.show');
            Route::patch('stock/{listing}', [SiteStockListingController::class, 'update'])->whereUlid('listing')->name('stock.update');
            Route::delete('stock/{listing}', [SiteStockListingController::class, 'destroy'])->whereUlid('listing')->name('stock.destroy');
            Route::post('stock/{listing}/photos', [SiteStockListingController::class, 'storePhotos'])->whereUlid('listing')->middleware('throttle:60,1')->name('stock.photos.store');
            Route::delete('stock/{listing}/photos', [SiteStockListingController::class, 'resetPhotos'])->whereUlid('listing')->name('stock.photos.reset');
            Route::delete('stock/{listing}/photos/{photo}', [SiteStockListingController::class, 'destroyPhoto'])->whereUlid(['listing', 'photo'])->name('stock.photos.destroy');

            Route::get('vehicles', [SiteVehicleController::class, 'index'])->name('vehicles.index');
            Route::get('vehicles/create', [SiteVehicleController::class, 'create'])->name('vehicles.create');
            Route::get('vehicles/import', [SiteVehicleImportController::class, 'create'])->name('vehicles.imports.create');
            Route::post('vehicles/import', [SiteVehicleImportController::class, 'store'])->middleware('throttle:20,1')->name('vehicles.imports.store');
            Route::post('vehicles', [SiteVehicleController::class, 'store'])->middleware('throttle:30,1')->name('vehicles.store');
            Route::get('vehicles/{vehicle}', [SiteVehicleController::class, 'show'])->whereUlid('vehicle')->name('vehicles.show');
            Route::patch('vehicles/{vehicle}', [SiteVehicleController::class, 'update'])->whereUlid('vehicle')->name('vehicles.update');
            Route::delete('vehicles/{vehicle}', [SiteVehicleController::class, 'destroy'])->whereUlid('vehicle')->name('vehicles.destroy');
            Route::post('vehicles/{vehicle}/photos', [VehiclePhotoController::class, 'siteUpload'])->whereUlid('vehicle')->middleware('throttle:60,1')->name('vehicles.photos.store');
            Route::post('vehicles/{vehicle}/photos/library', [VehiclePhotoController::class, 'siteLibrary'])->whereUlid('vehicle')->middleware('throttle:30,1')->name('vehicles.photos.library');
            Route::delete('vehicles/{vehicle}/photos/{photo}', [VehiclePhotoController::class, 'siteDestroy'])->whereUlid(['vehicle', 'photo'])->name('vehicles.photos.destroy');
            Route::put('vehicles/{vehicle}/angle', [VehiclePhotoController::class, 'siteAngle'])->whereUlid('vehicle')->name('vehicles.angle');
            Route::post('vehicles/{vehicle}/colors', [VehiclePhotoController::class, 'siteColor'])->whereUlid('vehicle')->name('vehicles.colors.store');
            Route::patch('vehicles/{vehicle}/colors/{color}', [VehiclePhotoController::class, 'siteUpdateColor'])->whereUlid(['vehicle', 'color'])->name('vehicles.colors.update');
            Route::delete('vehicles/{vehicle}/colors/{color}', [VehiclePhotoController::class, 'siteDestroyColor'])->whereUlid(['vehicle', 'color'])->name('vehicles.colors.destroy');
            Route::post('vehicles/{vehicle}/library', [SiteVehicleController::class, 'saveToLibrary'])->whereUlid('vehicle')->name('vehicles.library');
            Route::post('vehicles/{vehicle}/offers', [SiteOfferController::class, 'store'])->whereUlid('vehicle')->name('offers.store');
            Route::patch('offers/{offer}', [SiteOfferController::class, 'update'])->whereUlid('offer')->name('offers.update');
            Route::delete('offers/{offer}', [SiteOfferController::class, 'destroy'])->whereUlid('offer')->name('offers.destroy');
        });

    Route::get('media/block-previews/{preview}', [BlockPreviewController::class, 'show'])
        ->whereUlid('preview')
        ->name('block-previews.show');
    Route::get('media/series/{image}', [SeriesMediaImageController::class, 'show'])
        ->whereUlid('image')
        ->name('catalog-media.show');
    Route::get('media/series-gallery/{image:public_id}', [SeriesGalleryController::class, 'show'])
        ->whereUlid('image')
        ->name('catalog-gallery.show');
    Route::get('media/catalog/{path}', [CatalogImageController::class, 'show'])
        ->where('path', '(mark_small|mark_big|mark_dark|serie)/[A-Za-z0-9_/.-]+')
        ->name('catalog-images.show');

    // Platform surface: explicit platform permissions only, never Workspace roles (D-058).
    Route::prefix('platform/catalog')
        ->name('platform.catalog.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ViewCatalog->value)
        ->group(function () {
            $seriesRef = '\d{1,20}:\d{1,20}';

            Route::get('/', [CatalogBrowserController::class, 'index'])->name('index');
            Route::get('series/{series}', [CatalogBrowserController::class, 'series'])->where('series', $seriesRef)->name('series');

            Route::middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageCatalogMedia->value)->group(function () use ($seriesRef) {
                Route::post('series/{series}/media-sets', [SeriesMediaController::class, 'store'])->where('series', $seriesRef)->name('media.sets.store');
                Route::patch('media-sets/{set}', [SeriesMediaController::class, 'update'])->whereUlid('set')->name('media.sets.update');
                Route::delete('media-sets/{set}', [SeriesMediaController::class, 'destroy'])->whereUlid('set')->name('media.sets.destroy');
                Route::post('series/{series}/gallery', [SeriesGalleryController::class, 'store'])
                    ->where('series', $seriesRef)
                    ->middleware('throttle:30,1')
                    ->name('gallery.store');
                Route::put('series/{series}/gallery', [SeriesGalleryController::class, 'reorder'])->where('series', $seriesRef)->name('gallery.reorder');
                Route::delete('gallery/{image:public_id}', [SeriesGalleryController::class, 'destroy'])->whereUlid('image')->name('gallery.destroy');
                Route::post('media-sets/{set}/images', [SeriesMediaImageController::class, 'store'])
                    ->whereUlid('set')
                    ->middleware('throttle:60,1')
                    ->name('media.images.store');
                Route::delete('media-images/{image}', [SeriesMediaImageController::class, 'destroy'])
                    ->whereUlid('image')
                    ->name('media.images.destroy');
            });

            Route::get('{mark}', [CatalogBrowserController::class, 'mark'])->where('mark', '[a-z0-9_-]+')->name('mark');
            Route::get('{mark}/{model}', [CatalogBrowserController::class, 'model'])->where(['mark' => '[a-z0-9_-]+', 'model' => '[a-z0-9_-]+'])->name('model');
        });

    Route::prefix('platform/developers')
        ->name('platform.developers.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageDevelopers->value)
        ->group(function () {
            Route::get('/', [DeveloperProfileController::class, 'index'])->name('index');
            Route::post('/', [DeveloperProfileController::class, 'store'])->middleware('throttle:30,1')->name('store');
            Route::post('{developer}/suspend', [DeveloperProfileController::class, 'suspend'])->whereUlid('developer')->name('suspend');
            Route::post('{developer}/reactivate', [DeveloperProfileController::class, 'reactivate'])->whereUlid('developer')->name('reactivate');
            Route::put('{developer}/permissions', [DeveloperProfileController::class, 'updatePermissions'])->whereUlid('developer')->name('permissions.update');
        });

    // Official platform-owned Blocks (D-117): platform permission only, no Developer Profile.
    Route::prefix('platform/blocks')
        ->name('platform.blocks.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManagePlatformContent->value)
        ->group(function () {
            Route::get('/', [PlatformBlockController::class, 'index'])->name('index');
            Route::post('groups', [PlatformBlockGroupController::class, 'store'])->name('groups.store');
            Route::get('groups/{group}', [PlatformBlockGroupController::class, 'show'])->whereUlid('group')->name('groups.show');
            Route::patch('groups/{group}', [PlatformBlockGroupController::class, 'update'])->whereUlid('group')->name('groups.update');
            Route::post('groups/{group}/move', [PlatformBlockGroupController::class, 'move'])->whereUlid('group')->name('groups.move');
            Route::delete('groups/{group}', [PlatformBlockGroupController::class, 'destroy'])->whereUlid('group')->name('groups.destroy');
            Route::get('create', [PlatformBlockController::class, 'create'])->name('create');
            Route::post('/', [PlatformBlockController::class, 'store'])->middleware('throttle:block-create')->name('store');
            Route::get('{block}', [PlatformBlockController::class, 'show'])->whereUlid('block')->name('show');
            Route::patch('{block}', [PlatformBlockController::class, 'update'])->whereUlid('block')->name('update');
            Route::put('{block}/draft', [PlatformBlockController::class, 'draft'])->whereUlid('block')->middleware('throttle:block-draft')->name('draft');
            Route::post('{block}/versions/{version}/draft', [PlatformBlockController::class, 'copyVersion'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->middleware('throttle:block-draft')->name('versions.draft');
            Route::post('{block}/versions/{version}/preview', [PlatformBlockController::class, 'preview'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->middleware('throttle:block-draft')->name('versions.preview');
            Route::delete('{block}/versions/{version}/preview', [PlatformBlockController::class, 'removePreview'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->name('versions.preview.destroy');
            Route::post('{block}/publish', [PlatformBlockController::class, 'publish'])->whereUlid('block')->middleware('throttle:block-publish')->name('publish');
            Route::put('{block}/access', [PlatformBlockController::class, 'access'])->whereUlid('block')->name('access');
        });

    // Official platform-owned Templates (P9-007); editing happens in the shared Template Builder routes.
    Route::prefix('platform/templates')
        ->name('platform.templates.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManagePlatformContent->value)
        ->group(function () {
            Route::get('/', [PlatformTemplateController::class, 'index'])->name('index');
            Route::get('create', [PlatformTemplateController::class, 'create'])->name('create');
            Route::post('/', [PlatformTemplateController::class, 'store'])->middleware('throttle:template-create')->name('store');
        });

    // Official Marketplace Listings (P10-001): platform-owned products only; no public storefront yet (P10-002).
    Route::prefix('platform/marketplace')
        ->name('platform.marketplace.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManagePlatformContent->value)
        ->group(function () {
            Route::get('/', [PlatformMarketplaceController::class, 'index'])->name('index');
            Route::post('/', [PlatformMarketplaceController::class, 'store'])->middleware('throttle:30,1')->name('store');
            Route::get('{listing}', [PlatformMarketplaceController::class, 'show'])->whereUlid('listing')->name('show');
            Route::patch('{listing}', [PlatformMarketplaceController::class, 'update'])->whereUlid('listing')->name('update');
            Route::post('{listing}/publish', [PlatformMarketplaceController::class, 'publish'])->whereUlid('listing')->name('publish');
            Route::post('{listing}/unpublish', [PlatformMarketplaceController::class, 'unpublish'])->whereUlid('listing')->name('unpublish');
        });

    // Catalog licenses (D-121): Super Admin grants Site- or Workspace-scoped licenses and revokes them; purchases are P10-005.
    Route::prefix('platform/licenses')
        ->name('platform.licenses.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageCatalogLicenses->value)
        ->group(function () {
            Route::get('/', [CatalogLicenseController::class, 'index'])->name('index');
            Route::post('/', [CatalogLicenseController::class, 'store'])->middleware('throttle:30,1')->name('store');
            Route::delete('{license}', [CatalogLicenseController::class, 'destroy'])->whereUlid('license')->name('destroy');
        });

    Route::prefix('platform/settings')
        ->name('platform.settings.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManagePlatformSettings->value)
        ->group(function () {
            Route::get('/', [PlatformSettingsController::class, 'edit'])->name('edit');
            Route::put('/', [PlatformSettingsController::class, 'update'])->middleware('throttle:30,1')->name('update');
        });

    // Registered accounts for Super Admin: email, date, roles, plan and verification.
    Route::prefix('platform/users')
        ->name('platform.users.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageAccess->value)
        ->group(function () {
            Route::get('/', [PlatformUsersController::class, 'index'])->name('index');
        });

    // Beta operator access: Workspace plans + platform roles until paid billing ships (D-133).
    Route::prefix('platform/access')
        ->name('platform.access.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageAccess->value)
        ->group(function () {
            Route::get('/', [PlatformAccessController::class, 'index'])->name('index');
            Route::put('roles', [PlatformAccessController::class, 'syncRoles'])->middleware('throttle:30,1')->name('roles.update');
            Route::put('plan', [PlatformAccessController::class, 'assignPlan'])->middleware('throttle:30,1')->name('plan.update');
        });

    // Plan ↔ catalog access matrix (X-026), restricted to Super Admin catalog-license managers.
    Route::prefix('platform/catalog-access')
        ->name('platform.catalog-access.')
        ->middleware(EnsurePlatformPermission::class.':'.PlatformPermission::ManageCatalogLicenses->value)
        ->group(function () {
            Route::get('/', [CatalogAccessMatrixController::class, 'index'])->name('index');
            Route::put('blocks/{block}', [CatalogAccessMatrixController::class, 'block'])->whereUlid('block')->name('blocks.update');
            Route::put('templates/{template}', [CatalogAccessMatrixController::class, 'template'])->whereUlid('template')->name('templates.update');
        });

    // Developer Platform: the current User's own active Developer Profile, never Workspace context (D-093).
    Route::prefix('developer')
        ->name('developer.')
        ->middleware(EnsureActiveDeveloperProfile::class)
        ->group(function () {
            Route::get('/', DeveloperDashboardController::class)->name('dashboard');

            Route::prefix('blocks')
                ->name('blocks.')
                ->middleware(EnsureDeveloperPermission::class.':'.DeveloperPermission::CreateBlocks->value)
                ->group(function () {
                    Route::get('/', [DeveloperBlockController::class, 'index'])->name('index');
                    Route::get('create', [DeveloperBlockController::class, 'create'])->name('create');
                    Route::post('/', [DeveloperBlockController::class, 'store'])->middleware('throttle:block-create')->name('store');
                    Route::get('{block}', [DeveloperBlockController::class, 'show'])->whereUlid('block')->name('show');
                    Route::patch('{block}', [DeveloperBlockController::class, 'update'])->whereUlid('block')->name('update');
                    Route::put('{block}/draft', [DeveloperBlockController::class, 'draft'])->whereUlid('block')->middleware('throttle:block-draft')->name('draft');
                    Route::post('{block}/versions/{version}/draft', [DeveloperBlockController::class, 'copyVersion'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->middleware('throttle:block-draft')->name('versions.draft');
                    Route::post('{block}/versions/{version}/preview', [DeveloperBlockController::class, 'preview'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->middleware('throttle:block-draft')->name('versions.preview');
                    Route::delete('{block}/versions/{version}/preview', [DeveloperBlockController::class, 'removePreview'])->whereUlid('block')->where('version', '[0-9]+\.[0-9]+\.[0-9]+')->name('versions.preview.destroy');
                    Route::post('{block}/publish', [DeveloperBlockController::class, 'publish'])->whereUlid('block')->middleware('throttle:block-publish')->name('publish');
                    Route::put('{block}/access', [DeveloperBlockController::class, 'access'])->whereUlid('block')->name('access');
                });

            Route::prefix('templates')
                ->name('templates.')
                ->middleware(EnsureDeveloperPermission::class.':'.DeveloperPermission::CreateTemplates->value)
                ->group(function () {
                    Route::get('/', [DeveloperTemplateController::class, 'index'])->name('index');
                    Route::get('create', [DeveloperTemplateController::class, 'create'])->name('create');
                    Route::post('/', [DeveloperTemplateController::class, 'store'])->middleware('throttle:template-create')->name('store');
                });

            // Marketplace Listings of own products (P10-001): `submit_marketplace_item`, never moderation (D-118, D-120).
            Route::prefix('marketplace')
                ->name('marketplace.')
                ->middleware(EnsureDeveloperPermission::class.':'.DeveloperPermission::SubmitMarketplaceItem->value)
                ->group(function () {
                    Route::get('/', [DeveloperMarketplaceController::class, 'index'])->name('index');
                    Route::post('/', [DeveloperMarketplaceController::class, 'store'])->middleware('throttle:30,1')->name('store');
                    Route::get('{listing}', [DeveloperMarketplaceController::class, 'show'])->whereUlid('listing')->name('show');
                    Route::patch('{listing}', [DeveloperMarketplaceController::class, 'update'])->whereUlid('listing')->name('update');
                    Route::post('{listing}/publish', [DeveloperMarketplaceController::class, 'publish'])->whereUlid('listing')->name('publish');
                    Route::post('{listing}/unpublish', [DeveloperMarketplaceController::class, 'unpublish'])->whereUlid('listing')->name('unpublish');
                });
        });

    // Template Builder (P9-007): one Template of its platform or Developer author; others are 404.
    Route::prefix('studio/templates/{template}')
        ->name('studio.templates.')
        ->whereUlid('template')
        ->group(function () {
            Route::get('/', [TemplateController::class, 'show'])->name('show');
            Route::patch('/', [TemplateController::class, 'update'])->name('update');
            Route::put('access', [TemplateController::class, 'access'])->name('access');
            Route::post('publish', [TemplateController::class, 'publish'])->middleware('throttle:template-publish')->name('publish');
            Route::get('designer', [TemplateDesignerController::class, 'designer'])->name('designer');
            Route::get('preview', [TemplateDesignerController::class, 'preview'])->name('preview');
            Route::get('preview/frame', [TemplateDesignerController::class, 'frame'])->name('preview.frame');
            Route::post('pages', [TemplatePageController::class, 'store'])->name('pages.store');
            Route::patch('pages/{page}', [TemplatePageController::class, 'update'])->whereUlid('page')->name('pages.update');
            Route::delete('pages/{page}', [TemplatePageController::class, 'destroy'])->whereUlid('page')->name('pages.destroy');
            Route::post('pages/{page}/blocks', [TemplateBlockController::class, 'store'])->whereUlid('page')->name('blocks.store');
            Route::patch('blocks/{block}/state', [TemplateBlockController::class, 'state'])->whereUlid('block')->name('blocks.state');
            Route::post('blocks/{block}/move', [TemplateBlockController::class, 'move'])->whereUlid('block')->name('blocks.move');
            Route::post('blocks/{block}/duplicate', [TemplateBlockController::class, 'duplicate'])->whereUlid('block')->name('blocks.duplicate');
            Route::post('blocks/{block}/upgrade', [TemplateBlockController::class, 'upgrade'])->whereUlid('block')->name('blocks.upgrade');
            Route::patch('blocks/{block}/visibility', [TemplateBlockController::class, 'visibility'])->whereUlid('block')->name('blocks.visibility');
            Route::delete('blocks/{block}', [TemplateBlockController::class, 'destroy'])->whereUlid('block')->name('blocks.destroy');
        });
});

require __DIR__.'/settings.php';
