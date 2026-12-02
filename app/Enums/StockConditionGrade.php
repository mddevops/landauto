<?php

namespace App\Enums;

/**
 * Technical condition grade of a used Stock vehicle (ADR-012): A–D or damaged.
 */
enum StockConditionGrade: string
{
    case Excellent = 'a';
    case Good = 'b';
    case Fair = 'c';
    case Poor = 'd';
    case Damaged = 'damaged';

    public function label(): string
    {
        return match ($this) {
            self::Excellent => 'Отличное (A)',
            self::Good => 'Хорошее (B)',
            self::Fair => 'Среднее (C)',
            self::Poor => 'Плохое (D)',
            self::Damaged => 'Битый',
        };
    }
}
