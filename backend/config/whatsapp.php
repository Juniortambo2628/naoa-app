<?php

/*
 * The WhatsApp messages Naoa sends (App\Support\RsvpReminder), as Meta must
 * approve them: each key is the template's name, `body` its words and {{1}},
 * {{2}} what is filled in, in order. The words here are also what the message
 * log keeps, so a change goes back to Meta for approval, under a new name.
 * `php artisan whatsapp:templates` prints them to submit.
 */
return [
    'category' => 'UTILITY',
    'footer' => 'You asked for this one reminder on their wedding website.',
    'templates' => [
        // The couple, the wedding day, the date to reply by, the guest's own RSVP link.
        'naoa_rsvp' => [
            'body' => "You asked for a reminder to RSVP to {{1}}. The wedding is on {{2}}, and they’d love your answer by {{3}}.\n\nReply here: {{4}}\n\nIf you’ve already answered, there’s nothing more to do.",
            'example' => ['Amina & Tom', '12 June 2027', '12 May 2027', 'https://naoa.example/w/amina-and-tom/rsvp/ABCD1234'],
        ],
    ],
];
