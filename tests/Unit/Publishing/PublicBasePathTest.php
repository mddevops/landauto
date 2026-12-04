<?php

namespace Tests\Unit\Publishing;

use App\Models\Site;
use App\Publishing\Runtime\PublicBasePath;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicBasePathTest extends TestCase
{
    use RefreshDatabase;

    public function test_apply_for_site_rewrites_absolute_landflow_urls_to_the_request_base(): void
    {
        config([
            'publishing.public_domain' => 'my.dealershtab.test',
            'publishing.public_scheme' => 'https',
            'publishing.public_port' => null,
        ]);

        $site = Site::factory()->create(['public_number' => '829632681083']);
        $html = '<a href="https://my.dealershtab.test/829632681083/catalog">Каталог</a>'
            .' and '.PublicBasePath::TOKEN.'/used';

        $onCustom = PublicBasePath::applyForSite($html, '', $site);
        $this->assertSame(
            '<a href="/catalog">Каталог</a> and /used',
            $onCustom,
        );

        $onLandflow = PublicBasePath::applyForSite($html, '/829632681083', $site);
        $this->assertSame(
            '<a href="/829632681083/catalog">Каталог</a> and /829632681083/used',
            $onLandflow,
        );
    }

    public function test_apply_for_site_rewrites_json_escaped_landflow_urls(): void
    {
        config([
            'publishing.public_domain' => 'my.dealershtab.test',
            'publishing.public_scheme' => 'https',
            'publishing.public_port' => null,
        ]);

        $site = Site::factory()->create(['public_number' => '829632681083']);
        $payload = '{"action":{"type":"open_url","url":"https:\/\/my.dealershtab.test\/829632681083\/catalog"}}';

        $this->assertSame(
            '{"action":{"type":"open_url","url":"\/catalog"}}',
            PublicBasePath::applyForSite($payload, '', $site),
        );

        $this->assertSame(
            '{"action":{"type":"open_url","url":"\/829632681083\/catalog"}}',
            PublicBasePath::applyForSite($payload, '/829632681083', $site),
        );
    }

    public function test_apply_for_site_strips_blank_targets_from_rewritten_anchors(): void
    {
        config([
            'publishing.public_domain' => 'my.dealershtab.test',
            'publishing.public_scheme' => 'https',
            'publishing.public_port' => null,
        ]);

        $site = Site::factory()->create(['public_number' => '829632681083']);
        $html = '<a href="https://my.dealershtab.test/829632681083/catalog" class="nav" target="_blank" rel="noopener noreferrer">Каталог</a>';

        $this->assertSame(
            '<a href="/catalog" class="nav">Каталог</a>',
            PublicBasePath::applyForSite($html, '', $site),
        );
    }
}
