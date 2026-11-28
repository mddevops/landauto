<?php

namespace App\Http\Controllers\Popups;

use App\Assets\WorkspaceStorage;
use App\Http\Controllers\Controller;
use App\Http\Requests\Popups\UploadPopupMediaRequest;
use App\Models\PopupMedia;
use App\Models\Site;
use App\Support\DesignerScope;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

/**
 * Private uploads for the popup studio (logo, illustration, backgrounds, «Картинка»).
 * Files are Site-owned, addressed only by `public_id`, and never expose their storage path.
 */
class SitePopupMediaController extends Controller
{
    public function store(UploadPopupMediaRequest $request, Site $site, WorkspaceStorage $storage): JsonResponse
    {
        $file = $request->file('file');
        abort_if($file === null, 422);
        $mime = (string) $file->getMimeType();
        $extension = PopupMedia::IMAGE_TYPES[$mime] ?? PopupMedia::MOTION_TYPES[$mime] ?? null;
        abort_if($extension === null, 422);

        $info = getimagesize((string) $file->getRealPath());
        abort_if($info === false, 422);
        [$width, $height] = $info;

        $storage->assertCanStore($site->workspace, (int) $file->getSize());

        $media = new PopupMedia(['original_name' => Str::limit(trim($file->getClientOriginalName()) ?: 'file', 250, '')]);
        $media->public_id = $media->newUniqueId();
        $media->path = "popup-media/{$site->public_id}/{$media->public_id}.{$extension}";
        $media->mime_type = $mime;
        $media->size_bytes = (int) $file->getSize();
        $media->width = (int) $width;
        $media->height = (int) $height;
        $media->site()->associate($site);

        $disk = Storage::disk(PopupMedia::DISK);
        $disk->putFileAs(dirname($media->path), $file, basename($media->path));

        try {
            DB::transaction(fn () => $media->save());
        } catch (Throwable $exception) {
            $disk->delete($media->path);

            throw $exception;
        }

        return response()->json(self::present($site, $media), 201);
    }

    public function show(Site $site, PopupMedia $media, DesignerScope $scope): StreamedResponse
    {
        $scope->site($site);
        abort_unless($media->site_id === $site->id, 404);
        Gate::authorize('view', $site);

        return Storage::disk(PopupMedia::DISK)->response(
            $media->path,
            basename($media->path),
            [
                'Content-Type' => $media->mime_type,
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'private, max-age=31536000, immutable',
            ],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public static function present(Site $site, PopupMedia $media): array
    {
        return [
            'public_id' => $media->public_id,
            'name' => $media->original_name,
            'mime_type' => $media->mime_type,
            'size_bytes' => $media->size_bytes,
            'width' => $media->width,
            'height' => $media->height,
            'url' => route('sites.popups.media.show', ['site' => $site->public_id, 'media' => $media->public_id], false),
        ];
    }
}
