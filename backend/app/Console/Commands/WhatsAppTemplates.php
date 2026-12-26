<?php

namespace App\Console\Commands;

use App\Support\RsvpReminder;
use Illuminate\Console\Command;

/** The WhatsApp messages as Meta must approve them, to submit once (docs/whatsapp.md). */
class WhatsAppTemplates extends Command
{
    protected $signature = 'whatsapp:templates';

    protected $description = 'Print the WhatsApp messages to submit to Meta for approval';

    public function handle(): int
    {
        $this->line('Each one: category '.config('whatsapp.category').', language '.config('okjt.whatsapp.language', 'en').'.');
        $this->line('Footer: '.config('whatsapp.footer'));
        foreach (config('whatsapp.templates') as $name => $template) {
            $this->newLine();
            $this->info($name);
            $this->line($template['body']);
            $this->newLine();
            $this->line('Example: '.RsvpReminder::words($name, $template['example']));
        }

        return self::SUCCESS;
    }
}
