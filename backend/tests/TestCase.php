<?php

namespace Tests;

use App\Models\Wedding;
use App\Tenancy\CurrentWedding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Okjt\Kit\Auth\VerificationLink;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    /**
     * Every test runs inside one wedding, as the dashboard and guest site do:
     * it is current for factories, and requests name it in X-Wedding. Users
     * made with the factory join it with their factory role.
     */
    protected Wedding $wedding;

    protected function setUp(): void
    {
        parent::setUp();
        $this->wedding = Wedding::factory()->create();
        CurrentWedding::set($this->wedding);
        $this->withHeader('X-Wedding', $this->wedding->slug);
    }

    /** What the app's /verify-email page posts for this user's emailed (signed) link. */
    protected function verificationLinkParts($user): array
    {
        preg_match('#/verify-email/(\d+)/([0-9a-f]+)\?(.*)$#', VerificationLink::for($user), $m);
        parse_str($m[3], $query);

        return ['id' => (int) $m[1], 'hash' => $m[2]] + $query;
    }

    protected function tearDown(): void
    {
        CurrentWedding::set(null);
        parent::tearDown();
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('database.default', 'sqlite');
        $app['config']->set('database.connections.sqlite.driver', 'sqlite');
        $app['config']->set('database.connections.sqlite.database', ':memory:');
    }
}
