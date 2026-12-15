<?php

declare(strict_types=1);

namespace probatevalue\ukprobateiht\variables;

use probatevalue\ukprobateiht\services\ProbateIhtService;

class ProbateIhtVariable
{
    private ProbateIhtService $service;

    public function __construct(?ProbateIhtService $service = null)
    {
        $this->service = $service ?? new ProbateIhtService();
    }

    /**
     * @return array<string, mixed>
     */
    public function statutory(): array
    {
        return $this->service->getStatutory();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function schedules(): array
    {
        return $this->service->getSchedules();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function schedule(string $code): ?array
    {
        return $this->service->getSchedule($code);
    }

    /**
     * @return array<string, mixed>
     */
    public function probateDelays(): array
    {
        return $this->service->getProbateDelays();
    }

    /**
     * @return array<string, mixed>
     */
    public function emptyHomesClassF(): array
    {
        return $this->service->getEmptyHomesClassF();
    }

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function calculateEstate(array $inputs): array
    {
        return $this->service->calculateEstate($inputs);
    }

    /**
     * Render the interactive offline widget (returns Twig\Markup when available, otherwise raw HTML string).
     *
     * @param array<string, mixed> $options
     * @return mixed
     */
    public function render(array $options = [])
    {
        $html = $this->service->renderWidget($options);
        if (class_exists('\\Twig\\Markup')) {
            return new \Twig\Markup($html, 'UTF-8');
        }
        return $html;
    }
}
