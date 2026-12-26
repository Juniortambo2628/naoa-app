<!DOCTYPE html>
<html>
<body style="margin:0;padding:32px 16px;background:#F3EDE7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2B221C;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;">
        <div style="font-size:18px;font-weight:600;">naoa.</div>
        <h1 style="font-size:22px;margin:24px 0 8px;">{{ $erasure->name }} asked for their details to be deleted</h1>
        <p style="color:#6B5D52;margin:0 0 16px;">They asked through the {{ $wedding->name }} website. You have until {{ $due }} to deal with it. If nothing is done by then, Naoa deletes their details automatically.</p>
        @if ($erasure->details)<p style="color:#6B5D52;margin:0 0 16px;">They wrote: “{{ $erasure->details }}”</p>@endif
        <p style="margin:28px 0 0;"><a href="{{ $privacyUrl }}" style="color:#A06A47;font-weight:600;">See the request</a></p>
    </div>
</body>
</html>
