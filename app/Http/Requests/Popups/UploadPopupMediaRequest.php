<?php

namespace App\Http\Requests\Popups;

use App\Models\PopupMedia;
use App\Models\Site;
use App\Support\DesignerScope;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * Untrusted popup design upload: JPEG/PNG up to 600 KB, GIF up to 20 MB. SVG and any other
 * type are rejected; the detected MIME type must agree with the decoded file.
 */
class UploadPopupMediaRequest extends FormRequest
{
    public function authorize(DesignerScope $scope): bool
    {
        /** @var Site $site */
        $site = $this->route('site');
        $scope->site($site);

        return Gate::allows('editPopups', $site);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'file' => [
                'required',
                'file',
                'max:'.PopupMedia::MOTION_MAX_KILOBYTES,
                'mimetypes:'.implode(',', [...array_keys(PopupMedia::IMAGE_TYPES), ...array_keys(PopupMedia::MOTION_TYPES)]),
            ],
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $file = $this->file('file');

            if (! $file instanceof UploadedFile) {
                return;
            }

            $mime = (string) $file->getMimeType();

            if (isset(PopupMedia::IMAGE_TYPES[$mime]) && (int) $file->getSize() > PopupMedia::IMAGE_MAX_KILOBYTES * 1024) {
                $validator->errors()->add('file', 'Изображения JPEG и PNG должны быть не больше 600 Кб. GIF можно загружать до 20 Мб.');

                return;
            }

            $info = @getimagesize((string) $file->getRealPath());

            if ($info === false || $info['mime'] !== $mime) {
                $validator->errors()->add('file', 'Файл повреждён или не является изображением.');
            } elseif ($info[0] < 1 || $info[1] < 1 || $info[0] > PopupMedia::MAX_SIDE || $info[1] > PopupMedia::MAX_SIDE) {
                $validator->errors()->add('file', 'Каждая сторона изображения должна быть не больше '.PopupMedia::MAX_SIDE.' px.');
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'file.required' => 'Выберите файл.',
            'file.file' => 'Выберите файл.',
            'file.max' => 'Файл не должен быть больше 20 Мб.',
            'file.mimetypes' => 'Поддерживаются JPEG, JPG, PNG и GIF.',
        ];
    }
}
