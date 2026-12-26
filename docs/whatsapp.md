# RSVP reminders on WhatsApp

A guest who hasn't answered can ask for one reminder to RSVP. It goes by
email; WhatsApp is a second choice, and doesn't show on a wedding website
until all of this is done.

1. **A number.** Naoa needs a phone number of its own on Meta's WhatsApp
   platform: one that isn't already used in the WhatsApp or WhatsApp Business
   app. Never a couple's own number.
2. **A way to pay Meta.** Meta charges for each message it delivers.
3. **The message.** `php artisan whatsapp:templates` prints it. Submit it as
   it is (its name, category, language, footer and words), and wait for Meta's
   approval. To change its words, change `backend/config/whatsapp.php` under a
   new name and submit that.
4. **The server's settings** (`.env` on the server, never in the repository):
   `OKJT_WHATSAPP_TOKEN` (a permanent token that may send messages) and
   `OKJT_WHATSAPP_PHONE_NUMBER_ID`.
5. **Switch it on:** `NAOA_WHATSAPP_REMINDERS=true`, then
   `php artisan config:cache` and restart the queue worker.

To stop at any time, set it back to `false` and cache the config again.
Numbers already given are still deleted on time while it is off.

Each message sent, failed or skipped is in the `okjt_message_log` table. It
goes with the guest's details: 30 days after the last event, or as soon as
they are deleted.
