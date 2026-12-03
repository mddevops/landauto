<?php

namespace App\Support;

use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Customer-upload media disk (ADR-014 / D-076): Site Assets, Workspace Assets, Stock /
 * Vehicle photos and Popup media. Writes go to LANDFLOW_MEDIA_DISK; reads fall back to
 * `local` so pre-switchover files keep working without a bulk migrate.
 */
final class MediaDisk
{
    public const FALLBACK = 'local';

    /** @var list<string> */
    private const ALLOWED = ['local', 's3'];

    public static function name(): string
    {
        $disk = (string) config('filesystems.media_disk', self::FALLBACK);

        return in_array($disk, self::ALLOWED, true) ? $disk : self::FALLBACK;
    }

    public static function write(): Filesystem
    {
        return Storage::disk(self::name());
    }

    /**
     * Disk that currently holds the object (configured media disk first, then local).
     */
    public static function location(string $path): ?string
    {
        if (Storage::disk(self::name())->exists($path)) {
            return self::name();
        }

        if (self::name() !== self::FALLBACK && Storage::disk(self::FALLBACK)->exists($path)) {
            return self::FALLBACK;
        }

        return null;
    }

    public static function exists(string $path): bool
    {
        return self::location($path) !== null;
    }

    public static function get(string $path): ?string
    {
        $disk = self::location($path);

        if ($disk === null) {
            return null;
        }

        $contents = Storage::disk($disk)->get($path);

        return is_string($contents) ? $contents : null;
    }

    /**
     * @param  array<string, string|list<string>>  $headers
     */
    public static function response(string $path, ?string $name = null, array $headers = []): ?StreamedResponse
    {
        $disk = self::location($path);

        if ($disk === null) {
            return null;
        }

        return Storage::disk($disk)->response($path, $name ?? basename($path), $headers);
    }

    public static function putFileAs(string $directory, File|UploadedFile|string $file, string $name): string|false
    {
        return self::write()->putFileAs($directory, $file, $name);
    }

    public static function put(string $path, string $contents): bool
    {
        return self::write()->put($path, $contents);
    }

    /**
     * Copy within customer media storage (source may still live only on local).
     */
    public static function copy(string $from, string $to): bool
    {
        $contents = self::get($from);

        if ($contents === null) {
            return false;
        }

        return self::put($to, $contents);
    }

    /**
     * Deletes from the media disk and from local when they differ (legacy leftovers).
     */
    public static function delete(string $path): void
    {
        Storage::disk(self::name())->delete($path);

        if (self::name() !== self::FALLBACK) {
            Storage::disk(self::FALLBACK)->delete($path);
        }
    }
}
