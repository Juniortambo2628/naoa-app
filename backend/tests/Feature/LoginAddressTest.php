<?php

namespace Tests\Feature;

use Tests\TestCase;

class LoginAddressTest extends TestCase
{
    public function test_a_person_opening_login_goes_to_the_sign_in_page(): void
    {
        $this->get('/login', ['Accept' => 'text/html,application/xhtml+xml'])->assertRedirect('/sign-in');
    }

    public function test_the_app_still_gets_its_answer(): void
    {
        $this->get('/login', ['Accept' => 'application/json'])->assertUnauthorized()->assertJson(['message' => 'Unauthenticated.']);
        $this->get('/login', ['Accept' => '*/*'])->assertUnauthorized();
    }
}
