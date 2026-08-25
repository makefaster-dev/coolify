<?php

use App\Models\InstanceSettings;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Vite;

uses(RefreshDatabase::class);

beforeEach(function () {
    InstanceSettings::forceCreate([
        'id' => 0,
        'is_registration_enabled' => true,
    ]);
    User::factory()->create();
});

test('first-time guests get the critical stylesheet inlined instead of a blocking stylesheet link', function () {
    $appCss = Vite::asset('resources/css/app.css');
    $guestCss = Vite::asset('resources/css/guest.css');

    $this->get('/login')
        ->assertSuccessful()
        ->assertSee('.auth-card', false)
        ->assertDontSee('<link rel="stylesheet" href="'.$appCss.'"', false)
        ->assertDontSee('<link rel="stylesheet" href="'.$guestCss.'"', false)
        ->assertSee('warmStylesheets', false);
});

test('returning guests get a cacheable link to the guest stylesheet instead of the inline copy', function () {
    $guestCss = Vite::asset('resources/css/guest.css');

    $this->withUnencryptedCookie(config('session.cookie'), 'previously-seen')
        ->get('/login')
        ->assertSuccessful()
        ->assertSee('<link rel="stylesheet" href="'.$guestCss.'"', false)
        ->assertDontSee('.auth-card{', false);
});

test('authenticated pages keep the full application stylesheet', function () {
    $appCss = Vite::asset('resources/css/app.css');

    Team::query()->update(['show_boarding' => false]);
    Cache::flush();

    $this->actingAs(User::first())
        ->get('/')
        ->assertSuccessful()
        ->assertSee($appCss, false)
        ->assertDontSee('warmStylesheets', false);
});
