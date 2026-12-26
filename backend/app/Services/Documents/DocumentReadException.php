<?php

namespace App\Services\Documents;

use RuntimeException;

/** Reading failed; the message is shown to the person, who can retry or enter the details by hand. */
class DocumentReadException extends RuntimeException {}
