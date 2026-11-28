<?php

namespace Database\Factories;

use App\Models\PopupMedia;
use App\Models\Site;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<PopupMedia>
 */
class PopupMediaFactory extends Factory
{
    public function definition(): array
    {
        return [
            'site_id' => Site::factory(),
            'path' => 'popup-media/test/'.Str::lower((string) Str::ulid()).'.png',
            'original_name' => 'logo.png',
            'mime_type' => 'image/png',
            'size_bytes' => 1024,
            'width' => 320,
            'height' => 120,
        ];
    }
}
