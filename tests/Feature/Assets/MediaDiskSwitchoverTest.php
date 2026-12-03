<?php

namespace Tests\Feature\Assets;

use App\Enums\WorkspaceRole;
use App\Models\Site;
use App\Models\SiteAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Support\DefaultWorkspacePlan;
use App\Support\MediaDisk;
use App\Support\WorkspaceContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * ADR-014 / X-051: new uploads go to LANDFLOW_MEDIA_DISK; legacy local objects still resolve.
 */
class MediaDiskSwitchoverTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['filesystems.media_disk' => 's3']);
        Storage::fake('s3');
        Storage::fake('local');
    }

    public function test_new_site_asset_upload_writes_to_configured_media_disk(): void
    {
        [$user, $workspace, $site] = $this->siteFor(WorkspaceRole::Designer);

        $this->as($user, $workspace)
            ->post(route('sites.assets.store', $site), ['file' => UploadedFile::fake()->image('car.png', 320, 240)])
            ->assertSessionHasNoErrors();

        $asset = $site->assets()->sole();
        Storage::disk('s3')->assertExists($asset->path);
        Storage::disk('local')->assertMissing($asset->path);
        $this->assertSame('s3', MediaDisk::location($asset->path));
    }

    public function test_legacy_local_asset_is_served_via_read_fallback(): void
    {
        [$user, $workspace, $site] = $this->siteFor(WorkspaceRole::ContentEditor);
        $asset = SiteAsset::factory()->for($site)->create();
        Storage::disk('local')->put($asset->path, 'legacy-png-bytes');

        $this->assertSame('local', MediaDisk::location($asset->path));
        Storage::disk('s3')->assertMissing($asset->path);

        $response = $this->as($user, $workspace)->get(route('sites.assets.show', [$site, $asset]))->assertOk();
        $this->assertSame('image/png', $response->headers->get('Content-Type'));
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
    }

    public function test_missing_on_both_disks_is_not_found(): void
    {
        [$user, $workspace, $site] = $this->siteFor(WorkspaceRole::ContentEditor);
        $asset = SiteAsset::factory()->for($site)->create();

        $this->as($user, $workspace)->get(route('sites.assets.show', [$site, $asset]))->assertNotFound();
    }

    /**
     * @return array{0: User, 1: Workspace, 2: Site}
     */
    private function siteFor(WorkspaceRole $role): array
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['plan_id' => app(DefaultWorkspacePlan::class)->resolve()->id]);
        $workspace->addMember($user, $role);
        $site = Site::factory()->for($workspace)->create();

        return [$user, $workspace, $site];
    }

    private function as(User $user, Workspace $workspace): static
    {
        return $this->actingAs($user)->withSession([WorkspaceContext::SESSION_KEY => $workspace->public_id]);
    }
}
