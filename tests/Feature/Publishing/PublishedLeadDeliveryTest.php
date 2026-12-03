<?php

namespace Tests\Feature\Publishing;

use App\Enums\DeliveryDestinationType;
use App\Enums\DeliveryOutcome;
use App\Enums\DeliveryStatus;
use App\Enums\SubmissionMode;
use App\Integrations\Delivery\DeliveryAdapters;
use App\Models\FormRoute;
use App\Models\IntegrationProfile;
use App\Models\SiteIntegrationBinding;
use App\Models\Submission;
use App\Models\SubmissionDelivery;
use App\Models\SubmissionDeliveryAttempt;
use App\Publishing\PublishSite;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsPublishableSite;
use Tests\Concerns\RefreshCatalogDatabase;
use Tests\Concerns\SubmitsPublishedForms;
use Tests\Support\FakeDeliveryAdapter;
use Tests\TestCase;

/**
 * X-052: published popup lead → Submission → Delivery attempt (dealer-ready path).
 */
class PublishedLeadDeliveryTest extends TestCase
{
    use BuildsPublishableSite, RefreshCatalogDatabase, RefreshDatabase, SubmitsPublishedForms;

    private FakeDeliveryAdapter $adapter;

    protected function setUp(): void
    {
        parent::setUp();

        $this->buildPublishableSite();
        $this->withPublicNumber($this->site);

        $profile = IntegrationProfile::factory()->create(['workspace_id' => $this->workspace->id]);
        $binding = SiteIntegrationBinding::factory()->for($this->site)->create([
            'integration_profile_id' => $profile->id,
        ]);
        FormRoute::factory()->for($this->form)->create(['sort_order' => 1]);
        FormRoute::factory()->for($this->form)->webhook($binding)->create(['sort_order' => 2]);

        $this->adapter = new FakeDeliveryAdapter;
        $this->app->instance(DeliveryAdapters::class, new DeliveryAdapters([$this->adapter]));
    }

    public function test_published_popup_lead_creates_submission_and_delivery_attempts(): void
    {
        $this->actAsMember($this->owner);
        $outcome = app(PublishSite::class)->handle($this->site->fresh(), $this->owner);
        $this->assertTrue($outcome->succeeded());
        $version = $outcome->version;
        $this->assertNotNull($version);

        $this->onPublicHost(fn () => $this->postJson(
            "http://localhost/100000000001/_landflow/forms/{$version->public_id}/{$this->form->public_id}",
            [
                'fields' => [
                    'name' => 'Иван',
                    'phone' => '+7 (999) 111-22-33',
                    'consent' => true,
                ],
                'context' => [
                    'popup' => $this->popup->public_id,
                    'page' => $this->home->public_id,
                    'vehicle' => $this->vehicle->public_id,
                    'offer' => $this->offer->public_id,
                ],
            ],
        ))
            ->assertCreated()
            ->assertJsonPath('message', $this->form->success_message);

        $submission = Submission::query()->sole();
        $this->assertSame(SubmissionMode::Public, $submission->mode);
        $this->assertSame($this->form->id, $submission->form_id);
        $this->assertSame($this->popup->public_id, $submission->context['trusted']['popup']['public_id'] ?? null);

        $deliveries = SubmissionDelivery::query()->orderBy('id')->get();
        $this->assertCount(2, $deliveries);
        $this->assertTrue($deliveries->every(fn (SubmissionDelivery $delivery): bool => $delivery->submission_id === $submission->id
            && $delivery->status === DeliveryStatus::Delivered
            && $delivery->attempt_count === 1));
        $this->assertSame(
            [DeliveryDestinationType::Email, DeliveryDestinationType::Webhook],
            $deliveries->pluck('destination_type')->all(),
        );

        $attempt = SubmissionDeliveryAttempt::query()->firstOrFail();
        $this->assertSame([1, DeliveryOutcome::Success], [$attempt->attempt_number, $attempt->status]);
    }

    public function test_published_form_validation_returns_russian_copy(): void
    {
        $this->actAsMember($this->owner);
        $outcome = app(PublishSite::class)->handle($this->site->fresh(), $this->owner);
        $this->assertTrue($outcome->succeeded());
        $version = $outcome->version;
        $this->assertNotNull($version);

        $this->onPublicHost(fn () => $this->postJson(
            "http://localhost/100000000001/_landflow/forms/{$version->public_id}/{$this->form->public_id}",
            ['fields' => ['name' => '', 'phone' => '', 'consent' => false]],
        ))
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Проверьте правильность заполнения формы.')
            ->assertJsonPath('errors.phone', fn ($message): bool => is_string($message) && $message !== '')
            ->assertJsonPath('errors.consent', fn ($message): bool => is_string($message) && str_contains($message, 'соглас'));

        $this->assertSame(0, Submission::query()->count());
        $this->assertSame(0, SubmissionDelivery::query()->count());
    }
}
