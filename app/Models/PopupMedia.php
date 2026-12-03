<?php

namespace App\Models;

use App\Models\Concerns\HasImmutablePublicId;
use App\Support\MediaDisk;
use Database\Factories\PopupMediaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * Immutable picture or GIF uploaded for a Popup design (logo, illustration, background,
 * «Картинка»). Owned by one Site; replacing a file creates a new record.
 *
 * @property int $id
 * @property string $public_id
 * @property int $site_id
 * @property string $path
 * @property string $original_name
 * @property string $mime_type
 * @property int $size_bytes
 * @property int|null $width
 * @property int|null $height
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['original_name'])]
#[Hidden(['id', 'site_id', 'path'])]
class PopupMedia extends Model
{
    /** @use HasFactory<PopupMediaFactory> */
    use HasFactory, HasImmutablePublicId;

    public static function disk(): string
    {
        return MediaDisk::name();
    }

    /** Static pictures: JPEG/PNG up to 600 KB (Calltouch limit). */
    public const IMAGE_MAX_KILOBYTES = 600;

    /** Animated pictures: GIF up to 20 MB. Video is not supported. */
    public const MOTION_MAX_KILOBYTES = 20480;

    public const MAX_SIDE = 10000;

    /** Detected MIME type => stored extension. */
    public const IMAGE_TYPES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];

    public const MOTION_TYPES = [
        'image/gif' => 'gif',
    ];

    protected $table = 'popup_media';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function (PopupMedia $media): void {
            if ($media->isDirty(['site_id', 'path', 'mime_type', 'size_bytes', 'width', 'height'])) {
                throw new LogicException('Popup media files are immutable; upload a new file instead.');
            }
        });
    }

    /**
     * @return BelongsTo<Site, $this>
     */
    public function site(): BelongsTo
    {
        return $this->belongsTo(Site::class);
    }
}
