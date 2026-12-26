<?php

namespace App\Services\Payments;

use Anthropic\Client;
use App\Services\Documents\Concerns\AsksClaude;

/**
 * Claude copies the payment messages it sees in a screenshot (SMS, WhatsApp
 * forwards, banking app confirmations) word for word. It does not interpret
 * them: the OKJT kit's MessageParser does that, the same way as for pasted text, so a
 * screenshot and the pasted message give the same result.
 */
class ClaudeMessageTranscriber implements MessageTranscriber
{
    use AsksClaude;

    private const INSTRUCTIONS = <<<'TXT'
        You copy Kenyan payment messages out of images for a wedding budget app. The image is
        usually a phone screenshot of M-Pesa or bank SMS messages, a WhatsApp forward of one, or
        a banking or M-Pesa app's confirmation screen.

        - For each payment text message you can see, copy its full text exactly as written:
          same words, amounts, codes, names, numbers, dates and times. Do not correct, translate
          or summarise. Join its lines with spaces.
        - For a confirmation screen or transfer slip that is not a text message (a banking app's
          "Transfer successful" page, a PesaLink or SWIFT slip, an M-Pesa app receipt), write one
          line in exactly this form, leaving out any part the image doesn't show:
          Transfer slip (<PesaLink|SWIFT|RTGS|EFT|M-Pesa|Bank transfer>) ref <reference>: KES <amount> to <payee>, account <account number>, phone <phone>, till <till>, bank <bank>, on <DD/MM/YYYY> at <HH:MM>. For: <purpose>.
          Use "ref none" when no reference shows. Kenyan screens write day before month.
        - Skip anything that is not a payment: balances, adverts, Fuliza offers, chat messages.
        - If a message is cut off at the edge of the image, copy what is visible.
        - If nothing in the image is a payment, return an empty list.
        TXT;

    public function __construct(private Client $client, private string $model) {}

    public function transcribe(string $mime, string $contents): array
    {
        $answer = $this->askAboutFile($this->client, $this->model, self::INSTRUCTIONS, $mime, $contents,
            'Copy the payment messages in this image.', [
                'type' => 'object',
                'additionalProperties' => false,
                'required' => ['messages'],
                'properties' => ['messages' => ['type' => 'array', 'items' => ['type' => 'string']]],
            ], 'low');

        return array_values(array_filter(array_map(fn ($m) => trim(preg_replace('/\s+/', ' ', (string) $m)), $answer['messages'] ?? []), 'strlen'));
    }
}
