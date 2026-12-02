<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Internal warehouse fields of a Stock vehicle (ADR-012): receipt date, recommended retail price,
 * dealership label, key / parking place, internal note and the «выбыл со склада» state. All additive;
 * none of them is published.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->dateTime('received_at')->nullable()->after('availability');
            $table->unsignedBigInteger('rrp_minor')->nullable()->after('new_price_minor');
            $table->string('dealership_name', 120)->nullable()->after('inner_id');
            $table->string('key_number', 64)->nullable()->after('dealership_name');
            $table->string('parking_place', 64)->nullable()->after('key_number');
            $table->text('internal_note')->nullable()->after('parking_place');
            $table->boolean('is_withdrawn')->default(false)->after('internal_note');
            $table->dateTime('withdrawn_at')->nullable()->after('is_withdrawn');
            $table->string('withdrawn_reason', 16)->nullable()->after('withdrawn_at');
            $table->text('withdrawn_note')->nullable()->after('withdrawn_reason');
        });
    }

    public function down(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->dropColumn([
                'received_at',
                'rrp_minor',
                'dealership_name',
                'key_number',
                'parking_place',
                'internal_note',
                'is_withdrawn',
                'withdrawn_at',
                'withdrawn_reason',
                'withdrawn_note',
            ]);
        });
    }
};
