<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A customer Catalog vehicle has its own model year, chosen when it is added (a body made 2022–2025
 * can be added as a 2025 car). NULL for vehicles added before the field existed.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workspace_vehicles', function (Blueprint $table) {
            $table->unsignedSmallInteger('year')->nullable()->after('catalog_series_ref');
        });
    }

    public function down(): void
    {
        Schema::table('workspace_vehicles', function (Blueprint $table) {
            $table->dropColumn('year');
        });
    }
};
