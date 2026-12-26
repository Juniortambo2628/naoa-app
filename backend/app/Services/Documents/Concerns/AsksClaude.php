<?php

namespace App\Services\Documents\Concerns;

use Anthropic\Beta\Messages\BetaBase64ImageSource;
use Anthropic\Beta\Messages\BetaBase64PDFSource;
use Anthropic\Beta\Messages\BetaImageBlockParam;
use Anthropic\Beta\Messages\BetaJSONOutputFormat;
use Anthropic\Beta\Messages\BetaOutputConfig;
use Anthropic\Beta\Messages\BetaRequestDocumentBlock;
use Anthropic\Beta\Messages\BetaTextBlockParam;
use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\AuthenticationException;
use Anthropic\Core\Exceptions\BadRequestException;
use Anthropic\Core\Exceptions\RateLimitException;
use App\Services\Documents\DocumentReadException;

/**
 * Sends one file (PDF or image) to Claude and returns its answer as JSON in
 * the given schema (structured outputs). Failures become a
 * DocumentReadException a person can act on.
 */
trait AsksClaude
{
    /** @return array<string, mixed> */
    protected function askAboutFile(Client $client, string $model, string $system, string $mime, string $contents, string $prompt, array $schema, string $effort): array
    {
        $file = $mime === 'application/pdf'
            ? BetaRequestDocumentBlock::with(source: BetaBase64PDFSource::with(data: base64_encode($contents)))
            : BetaImageBlockParam::with(source: BetaBase64ImageSource::with(data: base64_encode($contents), mediaType: $mime));

        try {
            $message = $client->beta->messages->create(
                maxTokens: 16000,
                model: $model,
                system: $system,
                messages: [['role' => 'user', 'content' => [$file, BetaTextBlockParam::with(text: $prompt)]]],
                outputConfig: BetaOutputConfig::with(effort: $effort, format: BetaJSONOutputFormat::with(schema: $schema)),
                fallbacks: 'default',
                betas: ['server-side-fallback-2026-07-01'],
            );
        } catch (AuthenticationException) {
            throw new DocumentReadException('Automatic reading isn’t set up correctly. Enter the details by hand.');
        } catch (RateLimitException) {
            throw new DocumentReadException('Naoa is reading a lot of documents right now. Try again in a minute.');
        } catch (BadRequestException) {
            throw new DocumentReadException('This file couldn’t be read. Try a clearer photo or a PDF, or enter the details by hand.');
        } catch (APIStatusException|APIConnectionException) {
            throw new DocumentReadException('The reading service didn’t respond. Try again in a minute.');
        }

        if ($message->stopReason === 'refusal') {
            throw new DocumentReadException('This document couldn’t be read automatically. Enter the details by hand.');
        }
        if ($message->stopReason === 'max_tokens') {
            throw new DocumentReadException('This document is too long to read in one go. Enter the details by hand.');
        }

        foreach ($message->content as $block) {
            if ($block->type === 'text' && is_array($answer = json_decode($block->text, true))) {
                return $answer;
            }
        }

        throw new DocumentReadException('Nothing could be read from this document. Enter the details by hand.');
    }
}
