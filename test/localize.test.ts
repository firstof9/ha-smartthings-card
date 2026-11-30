import { describe, it, expect, afterEach } from 'vitest';
import { localize, translate, LANGUAGES } from '../src/localize/localize';
import { HomeAssistant } from '../src/types';

describe('localize', () => {
  afterEach(() => {
    delete LANGUAGES['de'];
    delete LANGUAGES['fr-ca'];
  });

  it('resolves nested English keys by default', () => {
    expect(localize('status.offline')).toBe('Offline');
    expect(localize('stages.wash')).toBe('Wash');
    expect(localize('editor.device_id')).toBe('Appliance Device');
  });

  it('interpolates placeholder replacements', () => {
    expect(localize('status.wifi', 'en', { state: 'Connected' })).toBe('Wi-Fi: Connected');
    expect(localize('status.door_status', 'en', { label: 'Fridge', state: 'Open' })).toBe('Fridge: Open');
  });

  it('resolves language from hass.locale.language and falls back from region to base to en', () => {
    LANGUAGES['de'] = {
      status: { offline: 'Getrennt' },
    };

    const hassDe = { locale: { language: 'de-DE' } } as HomeAssistant;
    expect(localize('status.offline', hassDe)).toBe('Getrennt');
    // Key missing in de falls back to en
    expect(localize('status.idle', hassDe)).toBe('Idle');
  });

  it('prefers exact region match over base language when available', () => {
    LANGUAGES['fr-ca'] = {
      status: { offline: 'Hors ligne (CA)' },
    };
    const hassFrCa = { language: 'fr_CA' } as HomeAssistant;
    expect(localize('status.offline', hassFrCa)).toBe('Hors ligne (CA)');
  });

  it('returns the key itself when no translation exists', () => {
    expect(localize('does.not.exist', 'en')).toBe('does.not.exist');
  });

  it('preserves translate() backwards-compatibility alias', () => {
    expect(translate('status.offline', 'en')).toBe('Offline');
  });
});
