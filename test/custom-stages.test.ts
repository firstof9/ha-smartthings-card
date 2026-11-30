import { describe, it, expect, beforeEach } from 'vitest';
import '../src/appliance-card';
import { ApplianceCard } from '../src/appliance-card';
import { ApplianceCardConfig, HomeAssistant } from '../src/types';

function makeEntity(entity_id: string, state: string, attributes: Record<string, unknown> = {}) {
  return {
    entity_id,
    state,
    attributes,
    last_changed: '2026-11-30T00:00:00Z',
    last_updated: '2026-11-30T00:00:00Z',
    context: { id: '1', parent_id: null, user_id: null },
  };
}

const FREEZE_DRYER_STAGES = [
  { key: 'prep', label: 'Prep', icon: 'mdi:timer-sand' },
  { key: 'freeze', label: 'Freeze', icon: 'mdi:snowflake' },
  { key: 'dry', label: 'Dry', icon: 'mdi:heat-wave' },
  { key: 'final_dry', label: 'Final dry', icon: 'mdi:fire' },
  { key: 'complete', label: 'Complete', icon: 'mdi:check-bold' },
];

const FREEZE_DRYER_STAGE_MAP = {
  '2': 'prep',
  '17': 'prep',
  '4': 'freeze',
  '5': 'dry',
  '6': 'final_dry',
  '44': 'final_dry',
  '7': 'complete',
};

describe('Custom stages, custom appliance type, elapsed time, and offline state', () => {
  let card: ApplianceCard;

  beforeEach(() => {
    card = document.createElement('appliance-card') as ApplianceCard;
    document.body.innerHTML = '';
    document.body.appendChild(card);
  });

  it('renders custom stages with done, active, and pending states via stage_map', async () => {
    const config: ApplianceCardConfig = {
      type: 'custom:appliance-card',
      appliance_type: 'custom',
      job_state_entity: 'sensor.freeze_dryer_state_code',
      time_entity: 'sensor.freeze_dryer_batch_elapsed',
      time_mode: 'elapsed',
      stages: FREEZE_DRYER_STAGES,
      stage_map: FREEZE_DRYER_STAGE_MAP,
    };

    card.setConfig(config);
    card.hass = {
      states: {
        'sensor.freeze_dryer_state_code': makeEntity('sensor.freeze_dryer_state_code', '5'),
        'sensor.freeze_dryer_batch_elapsed': makeEntity('sensor.freeze_dryer_batch_elapsed', '12.5', {
          unit_of_measurement: 'h',
        }),
      },
      callService: async () => {},
    } as HomeAssistant;

    await card.updateComplete;

    const steps = card.shadowRoot?.querySelectorAll('.custom-stage-step');
    expect(steps?.length).toBe(5);
    expect(steps?.[0].classList.contains('done')).toBe(true); // Prep
    expect(steps?.[1].classList.contains('done')).toBe(true); // Freeze
    expect(steps?.[2].classList.contains('active')).toBe(true); // Dry
    expect(steps?.[2].getAttribute('aria-current')).toBe('step');
    expect(steps?.[3].classList.contains('pending')).toBe(true); // Final dry
    expect(steps?.[4].classList.contains('pending')).toBe(true); // Complete

    // No broken default <img> for custom type when appliance_image is omitted
    expect(card.shadowRoot?.querySelector('img.appliance-img')).toBeNull();

    // Elapsed time formatted cleanly
    expect(card.shadowRoot?.querySelector('.time-fg')?.textContent).toBe('12:30:00');
  });

  it('renders optional per-stage progress bar only on the active stage', async () => {
    const config: ApplianceCardConfig = {
      type: 'custom:appliance-card',
      appliance_type: 'custom',
      appliance_image: '/local/harvest-right.png',
      job_state_entity: 'sensor.freeze_dryer_state_code',
      stage_progress_entity: 'sensor.freeze_dryer_phase_progress',
      stages: FREEZE_DRYER_STAGES,
      stage_map: FREEZE_DRYER_STAGE_MAP,
    };

    card.setConfig(config);
    card.hass = {
      states: {
        'sensor.freeze_dryer_state_code': makeEntity('sensor.freeze_dryer_state_code', '6'),
        'sensor.freeze_dryer_phase_progress': makeEntity('sensor.freeze_dryer_phase_progress', '68'),
      },
      callService: async () => {},
    } as HomeAssistant;

    await card.updateComplete;

    const img = card.shadowRoot?.querySelector('img.appliance-img') as HTMLImageElement | null;
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('/local/harvest-right.png');

    const progressBars = card.shadowRoot?.querySelectorAll('.custom-stage-progress');
    expect(progressBars?.length).toBe(1);
    expect(progressBars?.[0].getAttribute('aria-valuenow')).toBe('68');
  });

  it('shows offline indicator only when all configured entities are unavailable', async () => {
    const config: ApplianceCardConfig = {
      type: 'custom:appliance-card',
      appliance_type: 'custom',
      job_state_entity: 'sensor.freeze_dryer_state_code',
      time_entity: 'sensor.freeze_dryer_batch_elapsed',
      stages: FREEZE_DRYER_STAGES,
    };

    card.setConfig(config);

    // 1. Only one entity unavailable -> NOT offline
    card.hass = {
      states: {
        'sensor.freeze_dryer_state_code': makeEntity('sensor.freeze_dryer_state_code', 'unavailable'),
        'sensor.freeze_dryer_batch_elapsed': makeEntity('sensor.freeze_dryer_batch_elapsed', '3600'),
      },
      callService: async () => {},
    } as HomeAssistant;
    await card.updateComplete;

    expect(card.shadowRoot?.querySelector('.offline-indicator')).toBeNull();
    expect(card.shadowRoot?.querySelector('.timer-row')).not.toBeNull();

    // 2. All configured entities unavailable -> offline indicator shown, 88:88:88 hidden
    card.hass = {
      states: {
        'sensor.freeze_dryer_state_code': makeEntity('sensor.freeze_dryer_state_code', 'unavailable'),
        'sensor.freeze_dryer_batch_elapsed': makeEntity('sensor.freeze_dryer_batch_elapsed', 'unknown'),
      },
      callService: async () => {},
    } as HomeAssistant;
    await card.updateComplete;

    const offline = card.shadowRoot?.querySelector('.offline-indicator');
    expect(offline).not.toBeNull();
    expect(offline?.textContent).toContain('Offline');
    expect(card.shadowRoot?.querySelector('.timer-row')).toBeNull();
    expect(card.shadowRoot?.querySelector('.container')?.classList.contains('offline')).toBe(true);
  });

  it('defers offline indicator while a configured template has not yet resolved', async () => {
    const config: ApplianceCardConfig = {
      type: 'custom:appliance-card',
      appliance_type: 'custom',
      job_state_entity: 'sensor.freeze_dryer_state_code',
      power_template: "{{ 'on' }}",
      stages: FREEZE_DRYER_STAGES,
    };

    card.setConfig(config);
    card.hass = {
      states: {
        'sensor.freeze_dryer_state_code': makeEntity('sensor.freeze_dryer_state_code', 'unavailable'),
      },
      callService: async () => {},
    } as HomeAssistant;
    await card.updateComplete;

    expect(card.shadowRoot?.querySelector('.offline-indicator')).toBeNull();
  });
});
