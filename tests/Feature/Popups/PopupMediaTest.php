<?php

namespace Tests\Feature\Popups;

use App\Enums\WorkspaceRole;
use App\Models\Popup;
use App\Models\PopupMedia;
use App\Models\Site;
use App\Models\User;
use App\Models\Workspace;
use App\Popups\PopupLaunch;
use App\Support\DefaultWorkspacePlan;
use App\Support\WorkspaceContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PopupMediaTest extends TestCase
{
    use RefreshDatabase;

    private Workspace $workspace;

    private Site $site;

    private User $designer;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(PopupMedia::disk());
        // Uploads need a storage allowance (X-017); a Workspace without a Plan has none.
        $this->workspace = Workspace::factory()->create(['plan_id' => app(DefaultWorkspacePlan::class)->resolve()->id]);
        $this->site = Site::factory()->for($this->workspace)->create();
        $this->designer = User::factory()->create();
        $this->workspace->addMember($this->designer, WorkspaceRole::Designer);
    }

    public function test_designer_uploads_a_png_to_a_private_server_generated_path(): void
    {
        $response = $this->as($this->designer)->postJson(route('sites.popups.media.store', $this->site), [
            'file' => UploadedFile::fake()->image('../../logo.png', 320, 120)->size(300),
        ])->assertCreated();

        $media = PopupMedia::query()->sole();
        $this->assertSame("popup-media/{$this->site->public_id}/{$media->public_id}.png", $media->path);
        $this->assertSame(['image/png', 320, 120, $this->site->id], [$media->mime_type, $media->width, $media->height, $media->site_id]);
        Storage::disk(PopupMedia::disk())->assertExists($media->path);

        $response->assertJsonPath('public_id', $media->public_id)
            ->assertJsonPath('url', route('sites.popups.media.show', [$this->site, $media], false))
            ->assertJsonMissingPath('id')
            ->assertJsonMissingPath('path')
            ->assertJsonMissingPath('site_id');

        $this->as($this->designer)->get(route('sites.popups.media.show', [$this->site, $media]))
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_gif_may_reach_twenty_megabytes_but_pictures_stop_at_600_kb(): void
    {
        $store = fn (UploadedFile $file) => $this->as($this->designer)->postJson(route('sites.popups.media.store', $this->site), ['file' => $file]);
        $gif = base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', true);

        $store(UploadedFile::fake()->image('big.png')->size(601))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['file' => 'Изображения JPEG и PNG должны быть не больше 600 Кб. GIF можно загружать до 20 Мб.']);
        $store(UploadedFile::fake()->image('ok.jpg')->size(600))->assertCreated();

        $store(UploadedFile::fake()->createWithContent('anim.gif', (string) $gif))->assertCreated();
        $store(UploadedFile::fake()->create('clip.mp4', 10, 'video/mp4'))->assertUnprocessable()->assertJsonValidationErrors('file');

        $this->assertSame(2, PopupMedia::query()->count());
    }

    public function test_svg_scripts_and_disguised_files_are_rejected(): void
    {
        $store = fn (UploadedFile $file) => $this->as($this->designer)->postJson(route('sites.popups.media.store', $this->site), ['file' => $file]);

        $store(UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['file' => 'Поддерживаются JPEG, JPG, PNG и GIF.']);
        $store(UploadedFile::fake()->createWithContent('photo.png', '<?php echo 1; ?>'))->assertUnprocessable();
        $this->as($this->designer)->postJson(route('sites.popups.media.store', $this->site), [])->assertUnprocessable();

        $this->assertSame(0, PopupMedia::query()->count());
    }

    public function test_only_popup_editors_of_the_owning_site_may_upload_or_read(): void
    {
        $viewer = User::factory()->create();
        $this->workspace->addMember($viewer, WorkspaceRole::ContentEditor);
        $stranger = User::factory()->create();
        $media = PopupMedia::factory()->for($this->site)->create();

        $this->as($viewer)->postJson(route('sites.popups.media.store', $this->site), ['file' => UploadedFile::fake()->image('a.png')])->assertForbidden();
        $this->as($stranger)->postJson(route('sites.popups.media.store', $this->site), ['file' => UploadedFile::fake()->image('a.png')])->assertRedirect();

        $otherSite = Site::factory()->for($this->workspace)->create();
        $this->as($this->designer)->get("/sites/{$otherSite->public_id}/popup-media/{$media->public_id}")->assertNotFound();
        $this->as($this->designer)->get("/sites/{$this->site->public_id}/popup-media/{$media->id}")->assertNotFound();
        $this->as($stranger)->get(route('sites.popups.media.show', [$this->site, $media]))->assertRedirect();
        $this->assertSame(1, PopupMedia::query()->count());
    }

    public function test_popup_may_reference_only_its_own_site_media_and_index_lists_it(): void
    {
        $own = PopupMedia::factory()->for($this->site)->create();
        $foreign = PopupMedia::factory()->for(Site::factory()->for($this->workspace)->create())->create();

        $this->as($this->designer)->post(route('sites.popups.store', $this->site), $this->payload(['logo_media' => $foreign->public_id]))
            ->assertSessionHasErrors('launch');
        $this->assertSame(0, Popup::query()->count());

        $this->as($this->designer)->post(route('sites.popups.store', $this->site), $this->payload(['logo_media' => $own->public_id, 'media_file' => strtoupper($own->public_id)]))
            ->assertSessionHasNoErrors();

        $popup = Popup::query()->sole();
        $this->assertSame($own->public_id, $popup->launch_json['canvas']['appearance']['logo_media']);

        $this->as($this->designer)->get(route('sites.popups.index', $this->site))
            ->assertInertia(fn (Assert $page) => $page
                ->where("media.{$own->public_id}.name", $own->original_name)
                ->where("media.{$own->public_id}.url", route('sites.popups.media.show', [$this->site, $own], false))
                ->missing("media.{$foreign->public_id}")
                ->missing("media.{$own->public_id}.path")
                ->missing("media.{$own->public_id}.id"));
    }

    public function test_form_size_follows_the_calltouch_limits(): void
    {
        $normalized = fn (int $width, int $height) => PopupLaunch::present(['canvas' => [
            'width' => $width,
            'appearance' => ['height' => $height],
        ]]);

        foreach ([[260, 92], [1200, 600]] as [$width, $height]) {
            $canvas = $normalized($width, $height)['canvas'];
            $this->assertSame([$width, $height], [$canvas['width'], $canvas['appearance']['height']]);
        }

        foreach ([[259, 91], [1201, 601]] as [$width, $height]) {
            $canvas = $normalized($width, $height)['canvas'];
            $this->assertSame([300, 296], [$canvas['width'], $canvas['appearance']['height']]);
        }
    }

    /**
     * @param  array<string, mixed>  $appearance
     * @return array<string, mixed>
     */
    private function payload(array $appearance = []): array
    {
        return [
            'name' => 'Обратный звонок',
            'status' => true,
            'size' => 'large',
            'animation' => 'fade',
            'close_on_overlay' => true,
            'close_on_escape' => true,
            'show_close_button' => true,
            'mobile_fullscreen' => false,
            'launch' => ['canvas' => ['appearance' => $appearance]],
        ];
    }

    private function as(User $user): static
    {
        return $this->actingAs($user)->withSession([WorkspaceContext::SESSION_KEY => $this->workspace->public_id]);
    }
}
