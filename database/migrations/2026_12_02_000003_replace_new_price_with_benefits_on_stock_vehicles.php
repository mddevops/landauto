<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Stock price block (ADR-012): «Новая цена» is replaced by two benefits; the recommended retail
 * price (`rrp_minor`) is now derived on save as price + trade-in + direct benefit. The dropped
 * column was added earlier the same day and was never released.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->dropColumn('new_price_minor');
            $table->unsignedBigInteger('trade_in_benefit_minor')->nullable()->after('price_minor');
            $table->unsignedBigInteger('direct_benefit_minor')->nullable()->after('trade_in_benefit_minor');
        });
    }

    public function down(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->dropColumn(['trade_in_benefit_minor', 'direct_benefit_minor']);
            $table->unsignedBigInteger('new_price_minor')->nullable()->after('price_minor');
        });
    }
};
