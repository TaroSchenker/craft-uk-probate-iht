# UK Probate IHT & Executor Reference for Craft CMS 4 & 5

Add a 100% offline **UK Probate IHT & Nil-Rate Band Calculator**, HMRC IHT400 schedule reference, and official OGL v3.0 UK probate statistics summary to any Craft CMS 4 or Craft CMS 5 site.

## Requirements

- Craft CMS `^4.0 || ^5.0`
- PHP `>= 8.0.2`

## Installation

```bash
composer require probatevalue/craft-uk-probate-iht
php craft plugin/install uk-probate-iht
```

## Twig Usage

Render the interactive offline widget (zero external requests, zero frontend credit links):

```twig
{{ craft.ukProbateIht.render({
  theme: 'cream',
  defaultTab: 'iht',
  showData: true
}) }}
```

Call server-side statutory helpers directly in Twig:

```twig
{% set calc = craft.ukProbateIht.calculateEstate({
  property: 450000,
  otherAssets: 375000,
  liabilities: 0,
  charityGift: 50000,
  homeToDescendants: true,
  transferableAllowances: false
}) %}
Estimated IHT: £{{ calc.estimatedTax|number_format(0) }} (rate {{ (calc.effectiveRate * 100)|round }}%)

{% set iht407 = craft.ukProbateIht.schedule('IHT407') %}
{{ iht407.title }} — {{ iht407.thresholdNote }}

{% set delays = craft.ukProbateIht.probateDelays() %}
MoJ Q2 2026 open caseload: {{ delays.openCaseloadTotal|number_format(0) }}
```

## Licence & Attribution

- Plugin code: MIT Licence (see `LICENSE`).
- Official UK statistics bundled in `src/data/iht-reference.json`: Contains public sector information licensed under the Open Government Licence v3.0 (Ministry of Justice Family Court Statistics Quarterly Q2 2026, released `2026-09-24`; MHCLG Council Taxbase 2026, released `2026-11-18`).

## Resources & Disclaimer

Maintained by [Probate Value](https://probatevalue.co.uk/) (Known By One LLC, `contact@probatevalue.co.uk`).

- [Estate Valuation & UK IHT Calculator](https://probatevalue.co.uk/estate-valuation)
- [Executor Asset Register](https://probatevalue.co.uk/executor-asset-register)
- [UK Probate Delays Tracker](https://probatevalue.co.uk/probate-delays)
- [Empty Homes After Death (Class F)](https://probatevalue.co.uk/empty-homes-after-death)

Indicative statutory reference and planning utility only — Probate Value is not a RICS valuer, chartered surveyor, solicitor, law firm, estate agent, or tax adviser, and is not approved or endorsed by HMRC. Formal HMRC s.160 IHTA 1984 probate valuations and legal or tax advice must be obtained from an independent qualified valuer or probate solicitor.
