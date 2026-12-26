<?php

namespace App\Services\Privacy;

use App\Models\Document;
use App\Models\Wedding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * When a wedding's data is due to go, and the clearing itself (plan §4.11,
 * config naoa.retention). The clock starts at the wedding's last event: the
 * latest event date, or the wedding date when it has no dated events. A
 * wedding with no date is never cleared automatically.
 */
class Retention
{
    public function __construct(private GuestEraser $eraser) {}

    public function lastEventDate(Wedding $wedding): ?Carbon
    {
        $latest = DB::table('events')->where('wedding_id', $wedding->id)->max('event_date');
        $dates = array_filter([$latest ? Carbon::parse($latest) : null, $wedding->event_date]);

        return $dates ? max($dates)->copy()->startOfDay() : null;
    }

    public function guestDataDeletedOn(Wedding $wedding): ?Carbon
    {
        return $this->lastEventDate($wedding)?->addDays(config('naoa.retention.guest_days'));
    }

    public function financialRecordsDeletedOn(Wedding $wedding): ?Carbon
    {
        return $this->lastEventDate($wedding)?->addYears(config('naoa.retention.financial_years'));
    }

    /** @return array{last_event: ?string, guest_data_deleted_on: ?string, financial_records_deleted_on: ?string, guest_data_purged_at: ?string, financial_purged_at: ?string} */
    public function summary(Wedding $wedding): array
    {
        return [
            'last_event' => $this->lastEventDate($wedding)?->toDateString(),
            'guest_data_deleted_on' => $this->guestDataDeletedOn($wedding)?->toDateString(),
            'financial_records_deleted_on' => $this->financialRecordsDeletedOn($wedding)?->toDateString(),
            'guest_data_purged_at' => $wedding->guest_data_purged_at?->toIso8601String(),
            'financial_purged_at' => $wedding->financial_purged_at?->toIso8601String(),
            'guest_days' => (int) config('naoa.retention.guest_days'),
            'financial_years' => (int) config('naoa.retention.financial_years'),
        ];
    }

    public function purgeGuests(Wedding $wedding): int
    {
        $count = $this->eraser->eraseWedding($wedding->id);
        $wedding->forceFill(['guest_data_purged_at' => now()])->save();

        return $count;
    }

    /**
     * Booking and payment records and the paperwork behind them, after the
     * financial period: uploaded documents and their readings, bills,
     * payments, schedules, credits, bookings, terms acceptances and their
     * PDFs, and M-Pesa prompt records. Budget lines stay as plain estimates.
     */
    public function purgeFinancial(Wedding $wedding): void
    {
        DB::transaction(function () use ($wedding) {
            $id = $wedding->id;
            foreach (DB::table('documents')->where('wedding_id', $id)->get(['disk', 'path']) as $doc) {
                Storage::disk($doc->disk)->delete($doc->path);
            }
            foreach (DB::table('terms_acceptances')->where('wedding_id', $id)->whereNotNull('pdf_path')->pluck('pdf_path') as $path) {
                Storage::disk('local')->delete($path);
            }
            DB::table('okjt_mpesa_payments')->where('workspace_id', $id)->delete(); // M-Pesa prompts (the OKJT kit's)
            DB::table('terms_acceptances')->where('wedding_id', $id)->delete();
            DB::table('bookings')->where('wedding_id', $id)->delete();
            DB::table('vendor_credits')->where('wedding_id', $id)->delete();
            DB::table('budget_payments')->where('wedding_id', $id)->delete();
            DB::table('bill_lines')->whereIn('bill_id', DB::table('bills')->where('wedding_id', $id)->pluck('id'))->delete();
            DB::table('bills')->where('wedding_id', $id)->delete();
            DB::table('document_extractions')->where('wedding_id', $id)->delete();
            DB::table('documents')->where('wedding_id', $id)->delete();
            DB::table('revisions')->where('wedding_id', $id)->where('module', 'budget')->delete();
            $wedding->forceFill(['financial_purged_at' => now()])->save();
        });
    }

    /** Deletes uploaded files but keeps what Naoa read from them (the bills, payments and schedules). */
    public function deleteDocumentFiles(iterable $documents): int
    {
        $count = 0;
        foreach ($documents as $doc) {
            /** @var Document $doc */
            if ($doc->file_deleted_at) {
                continue;
            }
            Storage::disk($doc->disk)->delete($doc->path);
            $doc->forceFill(['file_deleted_at' => now()])->save();
            $count++;
        }

        return $count;
    }
}
