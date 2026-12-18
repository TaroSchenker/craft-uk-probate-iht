# Release Notes for UK Probate IHT & Executor Reference

## 1.0.1 - 2026-12-18

### Changed
- `extra.developer` and `extra.developerUrl` in `composer.json` now name the publishing Craft Console organization (Known by One, https://knownbyone.com), as the Plugin Store requires. No code changes.

## 1.0.0 - 2026-12-15

### Added
- Initial MIT release for Craft CMS 4 & 5 (`probatevalue/craft-uk-probate-iht`, handle `uk-probate-iht`).
- `craft.ukProbateIht` Twig variable and companion Twig functions (`ukProbateIhtCalculate`, `ukProbateIhtSchedule`, `ukProbateDelays`, `ukProbateEmptyHomesClassF`, `ukProbateIhtWidget`).
- Bundled offline `src/data/iht-reference.json` covering 2026/27 statutory UK IHT rules (NRB £325,000, RNRB £175,000, £2,000,000 RNRB taper, transferable spouse allowances up to £1,000,000, Schedule 1A 36% charity rate, excepted-estate vs IHT400 routes), 6 HMRC IHT400 schedules, and OGL v3.0 MoJ Q2 2026 & MHCLG 2026 summary statistics.
- Self-contained offline widget (`craft.ukProbateIht.render()`) with Solicitor Cream and Solicitor Navy presets and zero frontend credit links.
