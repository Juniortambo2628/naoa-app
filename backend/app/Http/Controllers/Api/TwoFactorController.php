<?php

namespace App\Http\Controllers\Api;

use Okjt\Kit\Http\Controllers\TwoFactorController as KitTwoFactorController;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

/** Turning two-step verification on and off: the OKJT kit's controller, with Naoa's QR codes. */
class TwoFactorController extends KitTwoFactorController
{
    protected function qrSvg(string $url): string
    {
        return (string) QrCode::size(200)->generate($url);
    }
}
