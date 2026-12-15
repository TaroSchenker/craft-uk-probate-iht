<?php

declare(strict_types=1);

namespace probatevalue\ukprobateiht;

use Craft;
use craft\base\Plugin as BasePlugin;
use craft\web\twig\variables\CraftVariable;
use probatevalue\ukprobateiht\twig\ProbateIhtTwigExtension;
use probatevalue\ukprobateiht\variables\ProbateIhtVariable;
use yii\base\Event;

/**
 * UK Probate IHT & Executor Reference plugin for Craft CMS 4 & 5.
 *
 * Registers the `craft.ukProbateIht` Twig variable (.statutory(),
 * .calculateEstate(...), .schedules(), .schedule('IHT407'),
 * .probateDelays(), .emptyHomesClassF(), .render()) and companion
 * Twig functions backed by a bundled offline 2026/27 UK IHT and
 * OGL v3.0 dataset.
 */
class Plugin extends BasePlugin
{
    public string $schemaVersion = '1.0.0';

    public bool $hasCpSettings = false;

    public bool $hasCpSection = false;

    public function init(): void
    {
        parent::init();

        Event::on(
            CraftVariable::class,
            CraftVariable::EVENT_INIT,
            static function (Event $event): void {
                /** @var CraftVariable $variable */
                $variable = $event->sender;
                $variable->set('ukProbateIht', ProbateIhtVariable::class);
            }
        );

        Craft::$app->view->registerTwigExtension(new ProbateIhtTwigExtension());
    }
}
