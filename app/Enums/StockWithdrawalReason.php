<?php

namespace App\Enums;

/**
 * Why a Stock vehicle left the warehouse (ADR-012). Informational only: no sales pipeline.
 */
enum StockWithdrawalReason: string
{
    case Return = 'return';
    case Sale = 'sale';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Return => 'Возврат',
            self::Sale => 'Продажа',
            self::Other => 'Другая',
        };
    }
}
