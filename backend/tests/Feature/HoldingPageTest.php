<?php

namespace Tests\Feature;

use Tests\TestCase;

class HoldingPageTest extends TestCase
{
    public function test_web_pages_show_the_holding_page_when_it_is_on(): void
    {
        config(['naoa.holding_page' => true]);

        $this->get('/')->assertOk()->assertSee('launching soon');
        $this->get('/admin/dashboard')->assertOk()->assertSee('launching soon');
    }

    public function test_the_api_and_health_check_keep_working_behind_it(): void
    {
        config(['naoa.holding_page' => true]);

        $this->get('/up')->assertOk();
        $this->getJson('/api/faqs')->assertOk();
    }

    public function test_the_app_is_served_when_it_is_off(): void
    {
        config(['naoa.holding_page' => false]);

        $this->get('/')->assertOk()->assertDontSee('launching soon');
    }
}
