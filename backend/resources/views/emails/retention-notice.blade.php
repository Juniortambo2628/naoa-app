<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#F3EDE7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2B221C;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
        <div style="font-size:18px;font-weight:600;">naoa.</div>
        <h1 style="font-size:22px;margin:24px 0 8px;">Your guests' details will be cleared on {{ $deletedOn }}</h1>
        <p style="color:#6B5D52;margin:0 0 16px;">To protect your guests, Naoa keeps their personal details only for a short time after {{ $wedding->name }}. On {{ $deletedOn }} we'll remove names, phone numbers, emails, RSVP messages, dietary notes, travel details and guestbook messages.</p>
        <p style="color:#6B5D52;margin:0 0 16px;">Your budget, payments and bookings stay, without guests' details. If you'd like a copy of your guest list or guestbook, download it before then.</p>
        <p style="margin:28px 0 0;"><a href="{{ $privacyUrl }}" style="color:#A06A47;font-weight:600;">Download and see what's kept</a></p>
    </div>
</body>
</html>
