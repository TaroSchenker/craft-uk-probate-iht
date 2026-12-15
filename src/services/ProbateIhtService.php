<?php

declare(strict_types=1);

namespace probatevalue\ukprobateiht\services;

class ProbateIhtService
{
    /** @var array<string, mixed>|null */
    private static ?array $catalogCache = null;

    private static bool $assetsEmitted = false;

    public static function resetAssetState(): void
    {
        self::$assetsEmitted = false;
    }

    /**
     * Load the bundled offline 2026/27 UK IHT, IHT400 schedules, and OGL v3.0 reference dataset.
     *
     * @return array<string, mixed>
     */
    public function getCatalog(): array
    {
        if (self::$catalogCache !== null) {
            return self::$catalogCache;
        }

        $path = dirname(__DIR__) . '/data/iht-reference.json';
        if (!is_file($path) || !is_readable($path)) {
            self::$catalogCache = [];
            return self::$catalogCache;
        }

        $raw     = file_get_contents($path);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;

        self::$catalogCache = is_array($decoded) ? $decoded : [];

        return self::$catalogCache;
    }

    /**
     * @return array<string, mixed>
     */
    public function getStatutory(): array
    {
        $catalog = $this->getCatalog();
        return is_array($catalog['statutory'] ?? null) ? $catalog['statutory'] : [];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getSchedules(): array
    {
        $catalog = $this->getCatalog();
        return is_array($catalog['schedules'] ?? null) ? $catalog['schedules'] : [];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getSchedule(string $code): ?array
    {
        $needle = strtoupper(trim($code));
        foreach ($this->getSchedules() as $schedule) {
            if (strtoupper((string) ($schedule['code'] ?? '')) === $needle) {
                return $schedule;
            }
        }
        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public function getProbateDelays(): array
    {
        $catalog = $this->getCatalog();
        return is_array($catalog['oglDatasets']['probateDelays'] ?? null) ? $catalog['oglDatasets']['probateDelays'] : [];
    }

    /**
     * @return array<string, mixed>
     */
    public function getEmptyHomesClassF(): array
    {
        $catalog = $this->getCatalog();
        return is_array($catalog['oglDatasets']['emptyHomesClassF'] ?? null) ? $catalog['oglDatasets']['emptyHomesClassF'] : [];
    }

    /**
     * Calculate deterministic 2026/27 UK Inheritance Tax, RNRB taper, Schedule 1A 36% charity rate, and reporting route.
     *
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function calculateEstate(array $inputs): array
    {
        $statutory = $this->getStatutory();

        $nrbBase            = (float) ($statutory['nilRateBand'] ?? 325000);
        $rnrbBase           = (float) ($statutory['residenceNilRateBand'] ?? 175000);
        $taperThreshold     = (float) ($statutory['rnrbTaperThreshold'] ?? 2000000);
        $standardRate       = (float) ($statutory['standardRate'] ?? 0.4);
        $reducedCharityRate = (float) ($statutory['reducedCharityRate'] ?? 0.36);
        $charityShare       = (float) ($statutory['charityBaselineThreshold'] ?? 0.1);
        $lowValueLimit      = (float) ($statutory['exceptedLowValueLimit'] ?? 325000);
        $exemptGrossLimit   = (float) ($statutory['exceptedExemptGrossLimit'] ?? 3000000);
        $giftsLimit         = (float) ($statutory['exceptedGiftsLimit'] ?? 250000);

        $property     = max(0.0, (float) ($inputs['property'] ?? 0));
        $otherAssets  = max(0.0, (float) ($inputs['otherAssets'] ?? 0));
        $gifts        = max(0.0, (float) ($inputs['gifts'] ?? 0));
        $liabilities  = max(0.0, (float) ($inputs['liabilities'] ?? 0));
        $spouseExempt = max(0.0, (float) ($inputs['spouseExempt'] ?? 0));
        $charityGift  = max(0.0, (float) ($inputs['charityGift'] ?? 0));

        $homeToDescendants      = !empty($inputs['homeToDescendants']);
        $transferableAllowances = !empty($inputs['transferableAllowances']);

        $grossEstate = $property + $otherAssets;
        $netEstate   = max(0.0, $grossEstate - $liabilities);
        $multiplier  = $transferableAllowances ? 2.0 : 1.0;

        $nilRateBand          = $nrbBase * $multiplier;
        $rnrbTaperReduction   = 0.0;
        $residenceNilRateBand = 0.0;

        if ($homeToDescendants && $property > 0.0) {
            $availableRnrb        = $rnrbBase * $multiplier;
            $rnrbTaperReduction   = max(0.0, $netEstate - $taperThreshold) / 2.0;
            $residenceNilRateBand = min($property, max(0.0, $availableRnrb - $rnrbTaperReduction));
        }

        $charityBaseline     = max(0.0, $netEstate + $gifts - $spouseExempt - $nilRateBand);
        $charityTenPctTarget = $charityBaseline * $charityShare;
        $qualifiesCharity36  = $charityBaseline > 0.0 && $charityGift >= $charityTenPctTarget;
        $effectiveRate       = $qualifiesCharity36 ? $reducedCharityRate : $standardRate;

        $chargeableEstate = max(0.0, $netEstate + $gifts - ($spouseExempt + $charityGift));
        $totalThreshold   = $nilRateBand + $residenceNilRateBand;
        $taxableAmount    = max(0.0, $chargeableEstate - $totalThreshold);
        $estimatedTax     = round($taxableAmount * $effectiveRate, 2);

        $grossWithGifts = $grossEstate + $gifts;
        if ($gifts > $giftsLimit) {
            $reportingRoute = 'iht400';
        } elseif ($grossWithGifts <= $lowValueLimit * $multiplier) {
            $reportingRoute = 'excepted-low-value';
        } elseif ($grossWithGifts <= $exemptGrossLimit && $chargeableEstate <= $nilRateBand) {
            $reportingRoute = 'excepted-exempt';
        } else {
            $reportingRoute = 'iht400';
        }

        return [
            'taxYear'              => '2026/27',
            'grossEstate'          => $grossEstate,
            'netEstate'            => $netEstate,
            'chargeableEstate'     => $chargeableEstate,
            'nilRateBand'          => $nilRateBand,
            'residenceNilRateBand' => $residenceNilRateBand,
            'rnrbTaperReduction'   => $rnrbTaperReduction,
            'totalThreshold'       => $totalThreshold,
            'charityBaseline'      => $charityBaseline,
            'charityTenPctTarget'  => $charityTenPctTarget,
            'qualifiesCharity36'   => $qualifiesCharity36,
            'effectiveRate'        => $effectiveRate,
            'taxableAmount'        => $taxableAmount,
            'estimatedTax'         => $estimatedTax,
            'reportingRoute'       => $reportingRoute,
        ];
    }

    /**
     * Render a self-contained offline UK Probate IHT widget with zero outbound links and single asset emit per page.
     *
     * @param array<string, mixed> $options
     */
    public function renderWidget(array $options = []): string
    {
        $theme = strtolower((string) ($options['theme'] ?? 'cream'));
        if (!in_array($theme, ['cream', 'navy'], true)) {
            $theme = 'cream';
        }

        $defaultTab = strtolower((string) ($options['defaultTab'] ?? 'iht'));
        if (!in_array($defaultTab, ['iht', 'schedules', 'data'], true)) {
            $defaultTab = 'iht';
        }

        $showData = array_key_exists('showData', $options) ? (bool) $options['showData'] : true;
        if (!$showData && $defaultTab === 'data') {
            $defaultTab = 'iht';
        }

        $title = trim((string) ($options['title'] ?? 'UK Probate IHT & Nil-Rate Band Calculator'));
        if ($title === '') {
            $title = 'UK Probate IHT & Nil-Rate Band Calculator';
        }

        $esc = static function (string $val): string {
            return htmlspecialchars($val, ENT_QUOTES, 'UTF-8');
        };

        $catalog     = $this->getCatalog();
        $catalogJson = json_encode(
            $catalog,
            JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE
        );
        if (!is_string($catalogJson)) {
            $catalogJson = '{}';
        }

        $tabs = [
            'iht'       => 'IHT Calculator',
            'schedules' => 'IHT400 Schedules',
        ];
        if ($showData) {
            $tabs['data'] = 'UK Probate Data';
        }

        $out = '';
        if (!self::$assetsEmitted) {
            $cssPath = dirname(__DIR__) . '/assets/uk-iht-calculator.css';
            $jsPath  = dirname(__DIR__) . '/assets/uk-iht-calculator.js';
            $css     = is_file($cssPath) ? (string) file_get_contents($cssPath) : '';
            $js      = is_file($jsPath) ? (string) file_get_contents($jsPath) : '';
            if ($css !== '') {
                $out .= '<style data-pviht-style="1">' . $css . '</style>' . "\n";
            }
            if ($js !== '') {
                $out .= '<script data-pviht-script="1">' . $js . '</script>' . "\n";
            }
            self::$assetsEmitted = true;
        }

        $out .= '<section class="pviht-widget pviht-theme-' . $esc($theme) . '" data-pviht-widget="1" data-pviht-tab="' . $esc($defaultTab) . '" data-pviht-theme="' . $esc($theme) . '" data-pviht-show-data="' . ($showData ? 'true' : 'false') . '" aria-label="' . $esc($title) . '">';
        $out .= '<div class="pviht-header">';
        $out .= '<div class="pviht-header-text"><h3 class="pviht-title">' . $esc($title) . '</h3><p class="pviht-subtitle">Offline 2026/27 Inheritance Tax threshold planner, IHT400 schedule guide, and official OGL v3.0 UK probate statistics.</p></div>';
        $out .= '<div class="pviht-tabs" role="tablist" aria-label="Calculator views">';
        foreach ($tabs as $tabKey => $tabLabel) {
            $active = $tabKey === $defaultTab;
            $out   .= '<button type="button" role="tab" class="pviht-tab' . ($active ? ' is-active' : '') . '" data-pviht-select-tab="' . $esc($tabKey) . '" aria-selected="' . ($active ? 'true' : 'false') . '">' . $esc($tabLabel) . '</button>';
        }
        $out .= '</div></div>';
        $out .= '<div class="pviht-stage" data-pviht-stage="1" aria-live="polite"><noscript><div class="pviht-noscript"><p>UK Inheritance Tax (2026/27): NRB £325,000, RNRB £175,000 (tapers £1 per £2 over £2,000,000), transferable spouse allowances up to £1,000,000, 40% standard vs 36% Schedule 1A charity rate.</p><p>Contains public sector information licensed under the Open Government Licence v3.0.</p></div></noscript></div>';
        $out .= '<p class="pviht-disclaimer">Indicative statutory reference and planning utility only — not legal, tax, financial, or valuation advice, and not approved or endorsed by HMRC. Formal HMRC s.160 IHTA 1984 probate valuations and legal or tax advice must be obtained from an independent qualified valuer or probate solicitor.</p>';
        $out .= '<script type="application/json" data-pviht-catalog="1">' . $catalogJson . '</script>';
        $out .= '</section>';

        return $out;
    }
}
