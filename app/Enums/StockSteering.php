<?php

namespace App\Enums;

/**
 * Steering wheel side of a Stock vehicle (ADR-012). Left-hand drive is the default.
 */
enum StockSteering: string
{
    case Left = 'left';
    case Right = 'right';

    public function label(): string
    {
        return match ($this) {
            self::Left => 'Левый руль',
            self::Right => 'Правый руль',
        };
    }
}
