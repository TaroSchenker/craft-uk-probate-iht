/* UK Probate IHT & Nil-Rate Band Calculator — Offline Interactive Script (Unminified) */

( function () {
	'use strict';

	function clampZero( value ) {
		var num = Number( value );
		if ( ! isFinite( num ) || num < 0 ) {
			return 0;
		}
		return num;
	}

	function formatGbp( amount ) {
		var rounded = Math.round( Number( amount ) || 0 );
		return '£' + rounded.toLocaleString( 'en-GB' );
	}

	function formatInt( amount ) {
		return Math.round( Number( amount ) || 0 ).toLocaleString( 'en-GB' );
	}

	function formatWeeks( weeks ) {
		return ( Number( weeks ) || 0 ).toFixed( 1 ) + ' wks';
	}

	function calculateIht( state, statutory ) {
		var nrbBase            = statutory.nilRateBand || 325000;
		var rnrbBase           = statutory.residenceNilRateBand || 175000;
		var taperThreshold     = statutory.rnrbTaperThreshold || 2000000;
		var standardRate       = statutory.standardRate || 0.4;
		var reducedCharityRate = statutory.reducedCharityRate || 0.36;
		var charityShare       = statutory.charityBaselineThreshold || 0.1;
		var lowValueLimit      = statutory.exceptedLowValueLimit || 325000;
		var exemptGrossLimit   = statutory.exceptedExemptGrossLimit || 3000000;
		var giftsLimit         = statutory.exceptedGiftsLimit || 250000;

		var property     = clampZero( state.property );
		var otherAssets  = clampZero( state.otherAssets );
		var gifts        = clampZero( state.gifts );
		var liabilities  = clampZero( state.liabilities );
		var spouseExempt = clampZero( state.spouseExempt );
		var charityGift  = clampZero( state.charityGift );

		var grossEstate = property + otherAssets;
		var netEstate   = Math.max( 0, grossEstate - liabilities );
		var multiplier  = state.transferableAllowances ? 2 : 1;

		var nilRateBand          = nrbBase * multiplier;
		var rnrbTaperReduction   = 0;
		var residenceNilRateBand = 0;

		if ( state.homeToDescendants && property > 0 ) {
			var availableRnrb    = rnrbBase * multiplier;
			rnrbTaperReduction   = Math.max( 0, netEstate - taperThreshold ) / 2;
			residenceNilRateBand = Math.min( property, Math.max( 0, availableRnrb - rnrbTaperReduction ) );
		}

		// Schedule 1A IHTA 1984 baseline: net estate + 7-year gifts - spouse exemption - available NRB (excluding RNRB and before charity gift).
		var charityBaseline       = Math.max( 0, netEstate + gifts - spouseExempt - nilRateBand );
		var charityTenPctTarget   = charityBaseline * charityShare;
		var qualifiesCharity36    = charityBaseline > 0 && charityGift >= charityTenPctTarget;
		var effectiveRate         = qualifiesCharity36 ? reducedCharityRate : standardRate;

		var totalExempt      = spouseExempt + charityGift;
		var chargeableEstate = Math.max( 0, netEstate + gifts - totalExempt );
		var totalThreshold   = nilRateBand + residenceNilRateBand;
		var taxableAmount    = Math.max( 0, chargeableEstate - totalThreshold );
		var estimatedTax     = Math.round( taxableAmount * effectiveRate * 100 ) / 100;

		var grossWithGifts = grossEstate + gifts;
		var reportingCode  = 'iht400';
		var reportingLabel = 'Full IHT400 return likely required';

		if ( gifts > giftsLimit ) {
			reportingCode  = 'iht400';
			reportingLabel = 'Full IHT400 return (7-year gifts exceed £250,000)';
		} else if ( grossWithGifts <= lowValueLimit * multiplier ) {
			reportingCode  = 'excepted-low-value';
			reportingLabel = 'Excepted estate (low value)';
		} else if ( grossWithGifts <= exemptGrossLimit && chargeableEstate <= nilRateBand ) {
			reportingCode  = 'excepted-exempt';
			reportingLabel = 'Excepted estate (exempt spouse/charity)';
		}

		return {
			grossEstate: grossEstate,
			netEstate: netEstate,
			chargeableEstate: chargeableEstate,
			nilRateBand: nilRateBand,
			residenceNilRateBand: residenceNilRateBand,
			rnrbTaperReduction: rnrbTaperReduction,
			totalThreshold: totalThreshold,
			charityBaseline: charityBaseline,
			charityTenPctTarget: charityTenPctTarget,
			qualifiesCharity36: qualifiesCharity36,
			effectiveRate: effectiveRate,
			taxableAmount: taxableAmount,
			estimatedTax: estimatedTax,
			reportingCode: reportingCode,
			reportingLabel: reportingLabel,
		};
	}

	function createEl( tag, className, text ) {
		var node = document.createElement( tag );
		if ( className ) {
			node.className = className;
		}
		if ( typeof text === 'string' ) {
			node.textContent = text;
		}
		return node;
	}

	function mountWidget( root, refData ) {
		var stage = root.querySelector( '[data-pviht-stage]' );
		if ( ! stage ) {
			return;
		}

		var state = {
			tab: root.getAttribute( 'data-pviht-tab' ) || 'iht',
			showData: 'false' !== root.getAttribute( 'data-pviht-show-data' ),
			property: 450000,
			otherAssets: 200000,
			gifts: 0,
			liabilities: 25000,
			spouseExempt: 0,
			charityGift: 0,
			homeToDescendants: true,
			transferableAllowances: false,
		};

		var tabButtons = root.querySelectorAll( '[data-pviht-select-tab]' );

		function syncTabButtons() {
			for ( var i = 0; i < tabButtons.length; i++ ) {
				var btn    = tabButtons[ i ];
				var key    = btn.getAttribute( 'data-pviht-select-tab' );
				var active = key === state.tab;
				btn.classList.toggle( 'is-active', active );
				btn.setAttribute( 'aria-selected', active ? 'true' : 'false' );
			}
		}

		function buildNumberField( idKey, labelText, currentValue, onChange ) {
			var field = createEl( 'div', 'pviht-field' );
			var label = createEl( 'label', 'pviht-label', labelText );
			var wrap  = createEl( 'div', 'pviht-input-wrap' );
			var pref  = createEl( 'span', 'pviht-prefix', '£' );
			var input = document.createElement( 'input' );
			input.type      = 'number';
			input.min       = '0';
			input.step      = '1000';
			input.className = 'pviht-input';
			input.value     = String( currentValue );
			input.setAttribute( 'data-pviht-field', idKey );
			input.setAttribute( 'aria-label', labelText );

			input.addEventListener( 'input', function () {
				onChange( clampZero( input.value ) );
			} );

			wrap.appendChild( pref );
			wrap.appendChild( input );
			field.appendChild( label );
			field.appendChild( wrap );
			return field;
		}

		function buildCheckbox( idKey, labelText, checked, onChange ) {
			var label = createEl( 'label', 'pviht-check' );
			var box   = document.createElement( 'input' );
			box.type    = 'checkbox';
			box.checked = Boolean( checked );
			box.setAttribute( 'data-pviht-field', idKey );
			box.addEventListener( 'change', function () {
				onChange( box.checked );
			} );
			var span = createEl( 'span', '', labelText );
			label.appendChild( box );
			label.appendChild( span );
			return label;
		}

		function buildMetric( labelText, valueText, noteText, isAccent, metricKey ) {
			var card = createEl( 'div', isAccent ? 'pviht-metric pviht-metric-accent' : 'pviht-metric' );
			var lbl  = createEl( 'p', 'pviht-metric-label', labelText );
			var val  = createEl( 'p', 'pviht-metric-value', valueText );
			if ( metricKey ) {
				val.setAttribute( 'data-pviht-out', metricKey );
			}
			card.appendChild( lbl );
			card.appendChild( val );
			if ( noteText ) {
				var note = createEl( 'p', 'pviht-metric-note', noteText );
				if ( metricKey ) {
					note.setAttribute( 'data-pviht-note', metricKey );
				}
				card.appendChild( note );
			}
			return card;
		}

		function renderIhtOutputs( outContainer ) {
			var res = calculateIht( state, refData.statutory || {} );
			outContainer.textContent = '';

			var metrics = createEl( 'div', 'pviht-metrics' );
			metrics.appendChild(
				buildMetric( 'Net Estate', formatGbp( res.netEstate ), 'Gross ' + formatGbp( res.grossEstate ), false, 'netEstate' )
			);
			metrics.appendChild(
				buildMetric(
					'Tax-Free Threshold',
					formatGbp( res.totalThreshold ),
					'NRB ' + formatGbp( res.nilRateBand ) + ' + RNRB ' + formatGbp( res.residenceNilRateBand ),
					false,
					'threshold'
				)
			);
			metrics.appendChild(
				buildMetric(
					'Taxable Estate',
					formatGbp( res.taxableAmount ),
					'Rate ' + Math.round( res.effectiveRate * 100 ) + '%' + ( res.qualifiesCharity36 ? ' (Schedule 1A)' : '' ),
					false,
					'taxableAmount'
				)
			);
			metrics.appendChild(
				buildMetric(
					'Estimated IHT',
					formatGbp( res.estimatedTax ),
					res.qualifiesCharity36 ? '36% charity rate applied' : '40% standard rate',
					true,
					'estimatedTax'
				)
			);
			outContainer.appendChild( metrics );

			var table = createEl( 'table', 'pviht-summary-table' );
			var tbody = document.createElement( 'tbody' );

			var rows = [
				[ 'Chargeable estate (after exemptions)', formatGbp( res.chargeableEstate ), 'chargeableEstate' ],
				[ 'Available Nil-Rate Band (NRB)', formatGbp( res.nilRateBand ), 'nrb' ],
				[
					'Residence Nil-Rate Band (RNRB)',
					formatGbp( res.residenceNilRateBand ) +
						( res.rnrbTaperReduction > 0 ? ' (tapered by ' + formatGbp( res.rnrbTaperReduction ) + ')' : '' ),
					'rnrb',
				],
				[
					'Schedule 1A 10% charity baseline target',
					formatGbp( res.charityTenPctTarget ) + ( res.qualifiesCharity36 ? ' — qualifies for 36% rate' : ' — standard 40% rate' ),
					'charityTarget',
				],
				[ 'Indicative HMRC reporting route', res.reportingLabel, 'reportingRoute' ],
			];

			for ( var r = 0; r < rows.length; r++ ) {
				var tr = document.createElement( 'tr' );
				var th = createEl( 'td', '', rows[ r ][ 0 ] );
				var td = createEl( 'td', 'pviht-num', rows[ r ][ 1 ] );
				td.setAttribute( 'data-pviht-row', rows[ r ][ 2 ] );
				tr.appendChild( th );
				tr.appendChild( td );
				tbody.appendChild( tr );
			}
			table.appendChild( tbody );
			outContainer.appendChild( table );
		}

		function renderIhtTab() {
			stage.textContent = '';

			var grid         = createEl( 'div', 'pviht-grid' );
			var outContainer = createEl( 'div', 'pviht-outputs' );

			var rerenderOutputs = function () {
				renderIhtOutputs( outContainer );
			};

			grid.appendChild(
				buildNumberField( 'property', 'Main residence / property (date-of-death OMV)', state.property, function ( v ) {
					state.property = v;
					rerenderOutputs();
				} )
			);
			grid.appendChild(
				buildNumberField( 'otherAssets', 'Other assets (savings, investments, jewellery, chattels)', state.otherAssets, function ( v ) {
					state.otherAssets = v;
					rerenderOutputs();
				} )
			);
			grid.appendChild(
				buildNumberField( 'liabilities', 'Debts, mortgage and funeral expenses', state.liabilities, function ( v ) {
					state.liabilities = v;
					rerenderOutputs();
				} )
			);
			grid.appendChild(
				buildNumberField( 'gifts', 'Chargeable gifts made in last 7 years', state.gifts, function ( v ) {
					state.gifts = v;
					rerenderOutputs();
				} )
			);
			grid.appendChild(
				buildNumberField( 'spouseExempt', 'Passing to surviving spouse or civil partner', state.spouseExempt, function ( v ) {
					state.spouseExempt = v;
					rerenderOutputs();
				} )
			);
			grid.appendChild(
				buildNumberField( 'charityGift', 'Charitable legacy (UK-qualifying charities)', state.charityGift, function ( v ) {
					state.charityGift = v;
					rerenderOutputs();
				} )
			);

			var toggles = createEl( 'div', 'pviht-toggles' );
			toggles.appendChild(
				buildCheckbox( 'homeToDescendants', 'Home passes to direct descendants (qualifies for RNRB)', state.homeToDescendants, function ( v ) {
					state.homeToDescendants = v;
					rerenderOutputs();
				} )
			);
			toggles.appendChild(
				buildCheckbox( 'transferableAllowances', 'Transferable unused spouse/civil partner NRB & RNRB (up to £1,000,000)', state.transferableAllowances, function ( v ) {
					state.transferableAllowances = v;
					rerenderOutputs();
				} )
			);

			stage.appendChild( grid );
			stage.appendChild( toggles );
			stage.appendChild( outContainer );
			rerenderOutputs();
		}

		function renderSchedulesTab() {
			stage.textContent = '';

			var statutory = refData.statutory || {};
			var deadlines = statutory.deadlines || { ihtPaymentMonths: 6, iht400FilingMonths: 12, recordRetentionYears: 20 };

			var topMetrics = createEl( 'div', 'pviht-metrics' );
			topMetrics.appendChild( buildMetric( 'Statutory Basis', 's.160 OMV', 'Open Market Value at date of death', false ) );
			topMetrics.appendChild( buildMetric( 'IHT407 Threshold', formatGbp( statutory.iht407SeparateListingThreshold || 1500 ), 'Itemise jewellery & chattels individually', false ) );
			topMetrics.appendChild( buildMetric( 'IHT Payment Due', deadlines.ihtPaymentMonths + ' months', 'From end of month of death', false ) );
			topMetrics.appendChild( buildMetric( 'IHT400 Filing', deadlines.iht400FilingMonths + ' months', 'Keep valuation records ' + deadlines.recordRetentionYears + ' yrs', false ) );
			stage.appendChild( topMetrics );

			var list = createEl( 'div', 'pviht-schedule-list' );
			var items = Array.isArray( refData.schedules ) ? refData.schedules : [];
			for ( var i = 0; i < items.length; i++ ) {
				var item = items[ i ];
				var card = createEl( 'div', 'pviht-schedule-card' );
				var head = createEl( 'div', 'pviht-schedule-head' );
				head.appendChild( createEl( 'span', 'pviht-schedule-code', item.code ) );
				head.appendChild( createEl( 'span', 'pviht-badge', item.category ) );
				card.appendChild( head );
				card.appendChild( createEl( 'p', 'pviht-schedule-title', item.title ) );
				card.appendChild( createEl( 'p', 'pviht-schedule-note', item.thresholdNote ) );
				card.appendChild( createEl( 'p', 'pviht-schedule-note', item.valuationGuidance ) );
				list.appendChild( card );
			}
			stage.appendChild( list );
		}

		function renderDataTab() {
			stage.textContent = '';

			var ogl      = refData.oglDatasets || {};
			var delays   = ogl.probateDelays || {};
			var classF   = ogl.emptyHomesClassF || {};

			stage.appendChild(
				createEl(
					'h4',
					'pviht-section-heading',
					'HMCTS Probate Delays — MoJ ' + ( delays.releaseQuarter || '2026-Q2' ) + ' (released ' + ( delays.releaseDate || '2026-09-24' ) + ')'
				)
			);

			var dMetrics = createEl( 'div', 'pviht-metrics' );
			dMetrics.appendChild( buildMetric( 'Open Caseload', formatInt( delays.openCaseloadTotal ), 'Workable ' + formatInt( delays.openCaseloadWorkable ), false ) );
			dMetrics.appendChild( buildMetric( 'Grants Issued', formatInt( delays.grantsAll ), 'Mean ' + formatWeeks( delays.allSubmissionMeanWeeks ), false ) );
			dMetrics.appendChild( buildMetric( 'Class F Homes', formatInt( classF.nationalClassF2026 ), ( classF.councilCount || 296 ) + ' English councils', false ) );
			dMetrics.appendChild( buildMetric( 'Class F Rate', ( classF.ratePer1000 || 4.81 ) + ' / 1,000', '+' + ( classF.yoyChangePct || 0.88 ) + '% YoY vs 2025', false ) );
			stage.appendChild( dMetrics );

			var table = createEl( 'table', 'pviht-data-table' );
			var thead = document.createElement( 'thead' );
			var hrow  = document.createElement( 'tr' );
			hrow.appendChild( createEl( 'th', '', 'Application Channel (Q2 2026)' ) );
			hrow.appendChild( createEl( 'th', 'pviht-num', 'Grants' ) );
			hrow.appendChild( createEl( 'th', 'pviht-num', 'Mean Wait' ) );
			hrow.appendChild( createEl( 'th', 'pviht-num', 'Median Wait' ) );
			thead.appendChild( hrow );
			table.appendChild( thead );

			var tbody    = document.createElement( 'tbody' );
			var channels = Array.isArray( delays.channels ) ? delays.channels : [];
			for ( var c = 0; c < channels.length; c++ ) {
				var ch = channels[ c ];
				var tr = document.createElement( 'tr' );
				tr.appendChild( createEl( 'td', '', ch.label ) );
				tr.appendChild( createEl( 'td', 'pviht-num', formatInt( ch.grants ) ) );
				tr.appendChild( createEl( 'td', 'pviht-num', formatWeeks( ch.meanWeeks ) ) );
				tr.appendChild( createEl( 'td', 'pviht-num', formatWeeks( ch.medianWeeks ) ) );
				tbody.appendChild( tr );
			}
			table.appendChild( tbody );
			stage.appendChild( table );

			stage.appendChild(
				createEl(
					'h4',
					'pviht-section-heading',
					'Top 5 English Councils by Class F Rate — MHCLG 2026 (released ' + ( classF.releaseDate || '2026-11-18' ) + ')'
				)
			);

			var cTable = createEl( 'table', 'pviht-data-table' );
			var cHead  = document.createElement( 'thead' );
			var cHrow  = document.createElement( 'tr' );
			cHrow.appendChild( createEl( 'th', '', 'Local Authority' ) );
			cHrow.appendChild( createEl( 'th', '', 'Region' ) );
			cHrow.appendChild( createEl( 'th', 'pviht-num', 'Class F Homes' ) );
			cHrow.appendChild( createEl( 'th', 'pviht-num', 'Per 1,000 Dwellings' ) );
			cHead.appendChild( cHrow );
			cTable.appendChild( cHead );

			var cBody    = document.createElement( 'tbody' );
			var councils = Array.isArray( classF.top5CouncilsByRatePer1000 ) ? classF.top5CouncilsByRatePer1000 : [];
			for ( var j = 0; j < councils.length; j++ ) {
				var item = councils[ j ];
				var ctr  = document.createElement( 'tr' );
				ctr.appendChild( createEl( 'td', '', item.name ) );
				ctr.appendChild( createEl( 'td', '', item.region ) );
				ctr.appendChild( createEl( 'td', 'pviht-num', formatInt( item.classF ) ) );
				ctr.appendChild( createEl( 'td', 'pviht-num', Number( item.ratePer1000 ).toFixed( 2 ) ) );
				cBody.appendChild( ctr );
			}
			cTable.appendChild( cBody );
			stage.appendChild( cTable );

			var oglNote = createEl(
				'p',
				'pviht-ogl-note',
				( ogl.attribution || 'Contains public sector information licensed under the Open Government Licence v3.0.' ) +
					' Sources: ' +
					( delays.publisher || 'Ministry of Justice' ) +
					' (' +
					( delays.sourceTitle || 'Family Court Statistics Quarterly: April to June 2026' ) +
					', ' +
					( delays.releaseDate || '2026-09-24' ) +
					') and ' +
					( classF.publisher || 'MHCLG' ) +
					' (' +
					( classF.sourceTitle || 'Council Taxbase: Local Authority Level Data for 2026' ) +
					', ' +
					( classF.releaseDate || '2026-11-18' ) +
					'; SI 1992/558 Class F 6-month post-grant exemption).'
			);
			stage.appendChild( oglNote );
		}

		function renderCurrentTab() {
			syncTabButtons();
			if ( 'schedules' === state.tab ) {
				renderSchedulesTab();
			} else if ( 'data' === state.tab && state.showData ) {
				renderDataTab();
			} else {
				state.tab = 'iht';
				renderIhtTab();
			}
		}

		for ( var t = 0; t < tabButtons.length; t++ ) {
			tabButtons[ t ].addEventListener( 'click', function ( ev ) {
				var targetTab = ev.currentTarget.getAttribute( 'data-pviht-select-tab' );
				if ( targetTab ) {
					state.tab = targetTab;
					renderCurrentTab();
				}
			} );
		}

		renderCurrentTab();
	}

	function initAll() {
		var nodes = document.querySelectorAll( '[data-pviht-widget="1"]' );
		for ( var i = 0; i < nodes.length; i++ ) {
			var node    = nodes[ i ];
			var refData = window.pvihtReferenceData || {};
			var script  = node.querySelector( 'script[data-pviht-catalog]' );
			if ( script && script.textContent ) {
				try {
					refData = JSON.parse( script.textContent );
				} catch ( err ) {
					refData = {};
				}
			}
			mountWidget( node, refData );
		}
	}

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', initAll );
	} else {
		initAll();
	}
} )();
