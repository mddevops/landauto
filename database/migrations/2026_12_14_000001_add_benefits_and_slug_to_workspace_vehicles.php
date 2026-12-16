<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Customer Catalog vehicles keep the two benefits that make up the recommended retail price
 * (`rrp_minor` = price + trade-in + direct benefit) and the preferred page address that is tried
 * when the vehicle is copied to a Site. Both are defaults only: Sites own their copies.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workspace_vehicle_offers', function (Blueprint $table) {
            $table->unsignedBigInteger('trade_in_minor')->nullable()->after('price_minor');
            $table->unsignedBigInteger('direct_benefit_minor')->nullable()->after('trade_in_minor');
        });

        Schema::table('workspace_vehicles', function (Blueprint $table) {
            $table->string('slug', 100)->nullable()->after('year');
        });
    }

    public function down(): void
    {
        Schema::table('workspace_vehicle_offers', function (Blueprint $table) {
            $table->dropColumn(['trade_in_minor', 'direct_benefit_minor']);
        });

        Schema::table('workspace_vehicles', function (Blueprint $table) {
            $table->dropColumn('slug');
        });
    }
};
