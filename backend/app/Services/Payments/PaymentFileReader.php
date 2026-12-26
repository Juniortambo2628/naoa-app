<?php

namespace App\Services\Payments;

use App\Services\Documents\DocumentReadException;
use Illuminate\Support\Facades\Log;
use Okjt\Kit\Payments\MessageParser;
use Smalot\PdfParser\Parser as PdfParser;

/**
 * Turns an uploaded screenshot or transfer slip into payment message text.
 * A PDF's own text is tried first, without AI (bank slips, M-Pesa receipts,
 * exported messages); only images and PDFs it can't read go to the
 * transcriber. The file itself is not kept.
 */
class PaymentFileReader
{
    public function __construct(
        private TransferSlipReader $slips,
        private MessageParser $parser,
        private MessageTranscriber $transcriber,
    ) {}

    /** @return array{messages: list<string>, read_by: string} */
    public function read(string $mime, string $contents): array
    {
        if ($mime === 'application/pdf' && ($text = $this->pdfText($contents)) !== '') {
            if ($slip = $this->slips->fromText($text)) {
                return ['messages' => [$slip], 'read_by' => 'text'];
            }
            $messages = array_values(array_filter($this->parser->parse($text), fn ($m) => $m['kind'] !== 'unknown'));
            if ($messages) {
                return ['messages' => array_column($messages, 'raw'), 'read_by' => 'text'];
            }
        }

        try {
            return ['messages' => $this->transcriber->transcribe($mime, $contents), 'read_by' => 'reader'];
        } catch (DocumentReadException $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('Reading payment screenshot failed', ['error' => $e->getMessage()]);
            throw new DocumentReadException('Something went wrong reading this file. Try again, or paste the message text.');
        }
    }

    private function pdfText(string $contents): string
    {
        try {
            return trim((new PdfParser)->parseContent($contents)->getText());
        } catch (\Throwable) {
            return '';
        }
    }
}
