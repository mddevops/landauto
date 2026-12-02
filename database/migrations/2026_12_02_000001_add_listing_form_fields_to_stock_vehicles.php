<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Single-page Stock form fields (ADR-012): catalog modification ref, documents, selected options,
 * extra price and media links. All additive and nullable / defaulted.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->string('catalog_modification_ref', 32)->nullable()->after('catalog_series_ref');
            $table->string('registration_number', 16)->nullable()->after('vin');
            $table->string('body_number', 32)->nullable()->after('registration_number');
            $table->string('steering', 8)->default('left')->after('body_number');
            $table->string('condition_grade', 16)->nullable()->after('steering');
            $table->string('pts_number', 32)->nullable()->after('pts_document_type');
            $table->string('sts_number', 32)->nullable()->after('pts_number');
            $table->boolean('is_certified')->default(false)->after('on_warranty');
            $table->boolean('registered_in_ru')->default(false)->after('not_customs_cleared');
            $table->boolean('no_mileage_in_ru')->default(false)->after('registered_in_ru');
            $table->boolean('vat_available')->default(false)->after('no_mileage_in_ru');
            $table->unsignedBigInteger('new_price_minor')->nullable()->after('price_minor');
            $table->string('source_url', 500)->nullable()->after('description');
            $table->string('location_address', 255)->nullable()->after('source_url');
            $table->string('video_url', 500)->nullable()->after('location_address');
            $table->string('panorama_url', 500)->nullable()->after('video_url');
            $table->json('selected_options')->nullable()->after('panorama_url');
        });
    }

    public function down(): void
    {
        Schema::table('stock_vehicles', function (Blueprint $table) {
            $table->dropColumn([
                'catalog_modification_ref',
                'registration_number',
                'body_number',
                'steering',
                'condition_grade',
                'pts_number',
                'sts_number',
                'is_certified',
                'registered_in_ru',
                'no_mileage_in_ru',
                'vat_available',
                'new_price_minor',
                'source_url',
                'location_address',
                'video_url',
                'panorama_url',
                'selected_options',
            ]);
        });
    }
};
