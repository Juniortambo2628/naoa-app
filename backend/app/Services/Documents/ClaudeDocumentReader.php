<?php

namespace App\Services\Documents;

use Anthropic\Client;
use App\Models\BudgetItem;
use App\Models\BudgetPayment;

/**
 * Reads a quotation, invoice or receipt with Claude: the file goes in as an
 * image or PDF, and the answer comes back as JSON in SCHEMA (structured
 * outputs), which is then normalised. Sums are not trusted here; they are
 * checked separately (ExtractionChecks).
 */
class ClaudeDocumentReader implements DocumentReader
{
    use Concerns\AsksClaude;

    private const INSTRUCTIONS = <<<'TXT'
        You read Kenyan wedding paperwork for a planning app: quotations, invoices, receipts,
        payment confirmations and contracts from vendors such as venues, caterers, décor and tent
        hire, make-up artists, photographers, MCs and transport.

        Extract exactly what the document says. Do not invent or correct values; leave a field
        null when the document doesn't show it. Amounts are plain numbers without currency
        symbols or commas.

        - lines: every charged line, in order. When a description embeds a quantity
          ("5 extra people each @ 5,500"), fill quantity and unit_price from it. Lines priced
          at 0 are included extras; keep them. Do NOT put deposits, payments received or
          balances in lines.
        - deposit_paid: money the document says has already been paid (e.g. "Deposit paid").
        - total: the sum of the charged lines as the document states it, before any deposit.
          If the document only states a balance and a deposit, total is balance + deposit.
        - balance: what the document says is still owed, if stated.
        - valid_until: for a quote, the date it stops being valid ("valid for 30 days" from the
          document's date gives that date); null if not stated.
        - dates: ISO format YYYY-MM-DD. Kenyan documents write day before month (09.11.2026 is
          9 November 2026).
        - payment_details: each way to pay that the document lists (M-Pesa number, paybill with
          account, till, bank account), copied exactly.
        - category: the budget category this belongs to.
        - wedding_related: false for things clearly unrelated to a wedding (utility bills,
          building materials).
        - kind: "contract" for agreements and terms (venue hire, service contracts), even when
          unsigned; "receipt" for a vendor's acknowledgement of money received.

        Payment stages (used in payment_terms and contract.stages), in the order they fall due:
        - percent with percent_of "total" for a share of the whole fee; percent_of "balance" for
          a share of what is left after the earlier stages ("40% of the balance"; "the balance"
          is 100 of balance). Copy the document's wording; do not fix a schedule that doesn't
          add up.
        - amount only when the document states one.
        - due_rule: on_signing (booking, deposit, on confirmation), fixed_date (give date),
          before_event (offset_days before the event: a week is 7, a month is 30), on_the_day,
          after_event (offset_days after), on_delivery (offset_days after the event if a
          delivery period is given, e.g. 8 weeks is 56).
        - refundable: true for damage or security deposits that are returned.
        - payment_terms: stages stated in an invoice's or quote's own terms and conditions;
          empty when it states none.

        contract (fill only for contracts; otherwise nulls and empty lists):
        - value: the total fee agreed. signed: true only if signatures or stamps are visible.
        - event_date: the event date the contract names.
        - service_start, service_end: the hours the vendor works, 24-hour HH:MM (a DJ "to 1am"
          ends 01:00). music_off_by: only for a venue's rule on when music must stop.
        - deadlines: things someone must do by a date other than paying (final guest numbers,
          menu changes, room list, delivery of photos), with the same due_rule fields.

        plan (fill only for programmes, room lists and key-persons sheets; otherwise nulls and
        empty lists). kind "programme" for a programme or run-sheet of an event; "room_list"
        for who sleeps where; "key_persons" for a list of who does what (MC, ushers, family
        contacts, bridal party, speakers) with phone numbers. Some documents hold more than one;
        fill every part you see and pick the kind that is most of it.
        - event_name, event_date: the event the document is about.
        - slots: every timed item in order, 24-hour HH:MM. person_name and role_label for who
          does it ("Uncle Peter", "MC"); vendor_name when a business does it (DJ, caterer).
          kind "setup" or "breakdown" for set-up and clearing, "behind_scenes" for items guests
          don't see (bride's preparation), otherwise "programme".
        - rooms: one entry per room, with every guest name in it, the property (hotel/venue),
          room number or name, room type, meal plan (RO, BB, HB, FB), check-in and check-out
          dates, and payer ("couple", "guest" or "family") when stated.
        - people: each person with a role, exactly as written: name, phone, role_label
          ("Maid of honour", "Lead usher", "Bride's family contact", "Vote of thanks"), side
          ("bride" or "groom") when stated, and the event if the role is for one event only.

        payment (fill only for receipts; otherwise nulls): the amount received, the date, the
        reference or transaction code, the method, the invoice number it was applied to, and
        unapplied true when the receipt says it is an overpayment, advance or not yet applied
        to an invoice.
        TXT;

    public function __construct(private Client $client, private string $model) {}

    public function name(): string
    {
        return 'claude:'.$this->model;
    }

    public function read(string $mime, string $contents): array
    {
        return FieldNormaliser::normalise($this->askAboutFile(
            $this->client, $this->model, self::INSTRUCTIONS, $mime, $contents,
            'Extract the fields from this document.', self::schema(), 'medium',
        ));
    }

    /** The JSON schema Claude fills in. */
    public static function schema(): array
    {
        $string = ['type' => ['string', 'null']];
        $number = ['type' => ['number', 'null']];
        $rule = ['type' => 'string', 'enum' => DueDates::RULES];
        $integer = ['type' => ['integer', 'null']];
        $stage = [
            'type' => 'object',
            'additionalProperties' => false,
            'required' => ['label', 'percent', 'percent_of', 'amount', 'due_rule', 'offset_days', 'date', 'refundable'],
            'properties' => [
                'label' => ['type' => 'string'],
                'percent' => $number,
                'percent_of' => ['type' => 'string', 'enum' => ['total', 'balance']],
                'amount' => $number,
                'due_rule' => $rule,
                'offset_days' => $integer,
                'date' => $string,
                'refundable' => ['type' => 'boolean'],
            ],
        ];

        return [
            'type' => 'object',
            'additionalProperties' => false,
            'required' => [
                'kind', 'wedding_related', 'vendor', 'client_name', 'number', 'issued_on', 'due_on', 'valid_until',
                'currency', 'lines', 'deposit_paid', 'total', 'balance', 'payment_details', 'category', 'notes',
                'payment_terms', 'contract', 'payment', 'plan',
            ],
            'properties' => [
                'kind' => ['type' => 'string', 'enum' => \App\Models\Document::KINDS],
                'wedding_related' => ['type' => 'boolean'],
                'vendor' => [
                    'type' => 'object',
                    'additionalProperties' => false,
                    'required' => ['name', 'phone', 'email', 'kra_pin'],
                    'properties' => ['name' => $string, 'phone' => $string, 'email' => $string, 'kra_pin' => $string],
                ],
                'client_name' => $string,
                'number' => $string,
                'issued_on' => $string,
                'due_on' => $string,
                'valid_until' => $string,
                'currency' => $string,
                'lines' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'additionalProperties' => false,
                        'required' => ['description', 'quantity', 'unit_price', 'amount'],
                        'properties' => [
                            'description' => ['type' => 'string'],
                            'quantity' => $number,
                            'unit_price' => $number,
                            'amount' => ['type' => 'number'],
                        ],
                    ],
                ],
                'deposit_paid' => $number,
                'total' => $number,
                'balance' => $number,
                'payment_details' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'additionalProperties' => false,
                        'required' => ['method', 'number', 'account'],
                        'properties' => [
                            'method' => ['type' => 'string', 'enum' => ['mpesa_number', 'mpesa_paybill', 'mpesa_till', 'bank', 'other']],
                            'number' => ['type' => 'string'],
                            'account' => $string,
                        ],
                    ],
                ],
                'category' => ['type' => 'string', 'enum' => BudgetItem::CATEGORIES],
                'notes' => $string,
                'payment_terms' => ['type' => 'array', 'items' => $stage],
                'contract' => [
                    'type' => 'object',
                    'additionalProperties' => false,
                    'required' => ['value', 'signed', 'event_date', 'service_start', 'service_end', 'music_off_by', 'stages', 'deadlines'],
                    'properties' => [
                        'value' => $number,
                        'signed' => ['type' => 'boolean'],
                        'event_date' => $string,
                        'service_start' => $string,
                        'service_end' => $string,
                        'music_off_by' => $string,
                        'stages' => ['type' => 'array', 'items' => $stage],
                        'deadlines' => [
                            'type' => 'array',
                            'items' => [
                                'type' => 'object',
                                'additionalProperties' => false,
                                'required' => ['label', 'due_rule', 'offset_days', 'date'],
                                'properties' => ['label' => ['type' => 'string'], 'due_rule' => $rule, 'offset_days' => $integer, 'date' => $string],
                            ],
                        ],
                    ],
                ],
                'plan' => [
                    'type' => 'object',
                    'additionalProperties' => false,
                    'required' => ['event_name', 'event_date', 'property', 'slots', 'rooms', 'people'],
                    'properties' => [
                        'event_name' => $string,
                        'event_date' => $string,
                        'property' => $string,
                        'slots' => ['type' => 'array', 'items' => [
                            'type' => 'object', 'additionalProperties' => false,
                            'required' => ['start_time', 'end_time', 'title', 'location', 'person_name', 'role_label', 'vendor_name', 'kind'],
                            'properties' => [
                                'start_time' => ['type' => 'string'], 'end_time' => $string, 'title' => ['type' => 'string'],
                                'location' => $string, 'person_name' => $string, 'role_label' => $string, 'vendor_name' => $string,
                                'kind' => ['type' => 'string', 'enum' => \App\Models\ScheduleItem::KINDS],
                            ],
                        ]],
                        'rooms' => ['type' => 'array', 'items' => [
                            'type' => 'object', 'additionalProperties' => false,
                            'required' => ['guest_names', 'property', 'room', 'room_type', 'meal_plan', 'check_in', 'check_out', 'payer'],
                            'properties' => [
                                'guest_names' => ['type' => 'array', 'items' => ['type' => 'string']],
                                'property' => $string, 'room' => $string, 'room_type' => $string,
                                'meal_plan' => ['type' => ['string', 'null'], 'enum' => ['RO', 'BB', 'HB', 'FB', null]],
                                'check_in' => $string, 'check_out' => $string,
                                'payer' => ['type' => ['string', 'null'], 'enum' => ['couple', 'guest', 'family', null]],
                            ],
                        ]],
                        'people' => ['type' => 'array', 'items' => [
                            'type' => 'object', 'additionalProperties' => false,
                            'required' => ['name', 'phone', 'role_label', 'side', 'event_name'],
                            'properties' => [
                                'name' => ['type' => 'string'], 'phone' => $string, 'role_label' => ['type' => 'string'],
                                'side' => ['type' => ['string', 'null'], 'enum' => ['bride', 'groom', null]], 'event_name' => $string,
                            ],
                        ]],
                    ],
                ],
                'payment' => [
                    'type' => 'object',
                    'additionalProperties' => false,
                    'required' => ['amount', 'paid_on', 'reference', 'method', 'applied_to_number', 'unapplied'],
                    'properties' => [
                        'amount' => $number,
                        'paid_on' => $string,
                        'reference' => $string,
                        'method' => ['type' => 'string', 'enum' => BudgetPayment::METHODS],
                        'applied_to_number' => $string,
                        'unapplied' => ['type' => 'boolean'],
                    ],
                ],
            ],
        ];
    }
}
