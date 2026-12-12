<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Collections («Подборки») of the customer Catalog get an emoji icon shown next to the name.
 * Workspace-scoped table; NULL means the default icon is drawn in the UI.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicle_collections', function (Blueprint $table) {
            $table->string('icon', 32)->nullable()->after('name');
        });
    }

    public function down(): void
    {
        Schema::table('vehicle_collections', function (Blueprint $table) {
            $table->dropColumn('icon');
        });
    }
};
