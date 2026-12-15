<?php

declare(strict_types=1);

namespace probatevalue\ukprobateiht\twig;

use probatevalue\ukprobateiht\services\ProbateIhtService;
use Twig\Extension\AbstractExtension;
use Twig\TwigFunction;

class ProbateIhtTwigExtension extends AbstractExtension
{
    private ProbateIhtService $service;

    public function __construct(?ProbateIhtService $service = null)
    {
        $this->service = $service ?? new ProbateIhtService();
    }

    /**
     * @return array<int, TwigFunction>
     */
    public function getFunctions(): array
    {
        return [
            new TwigFunction('ukProbateIhtStatutory', [$this->service, 'getStatutory']),
            new TwigFunction('ukProbateIhtCalculate', [$this->service, 'calculateEstate']),
            new TwigFunction('ukProbateIhtSchedule', [$this->service, 'getSchedule']),
            new TwigFunction('ukProbateIhtSchedules', [$this->service, 'getSchedules']),
            new TwigFunction('ukProbateDelays', [$this->service, 'getProbateDelays']),
            new TwigFunction('ukProbateEmptyHomesClassF', [$this->service, 'getEmptyHomesClassF']),
            new TwigFunction('ukProbateIhtWidget', [$this->service, 'renderWidget'], ['is_safe' => ['html']]),
        ];
    }
}
