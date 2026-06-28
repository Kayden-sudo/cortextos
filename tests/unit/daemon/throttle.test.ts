import { describe, it, expect } from 'vitest';
import { computeAgentMode, livenessOverrideFor, type ThrottleState } from '../../../src/daemon/throttle';

const critical: ThrottleState = {
  level: 'critical',
  paused_agents: ['liam', 'nika-marketer', 'ipurple'],
  never_pause: ['sam', 'analyst', 'ledger'],
  actions: { widen_noncritical_cron_intervals: true, widen_multiplier: 2 },
  liveness_override: { flag_hours_add: 1, escalate_hours_add: 4 },
};

describe('computeAgentMode', () => {
  it('no throttle / clear -> normal', () => {
    expect(computeAgentMode(null, 'liam')).toEqual({ kind: 'normal' });
    expect(computeAgentMode({ level: 'clear' }, 'liam')).toEqual({ kind: 'normal' });
    expect(computeAgentMode({ level: 'warn' }, 'liam')).toEqual({ kind: 'normal' });
  });

  it('paused_agents -> paused', () => {
    expect(computeAgentMode(critical, 'liam')).toEqual({ kind: 'paused' });
    expect(computeAgentMode(critical, 'ipurple')).toEqual({ kind: 'paused' });
  });

  it('never_pause -> normal even at critical', () => {
    expect(computeAgentMode(critical, 'sam')).toEqual({ kind: 'normal' });
    expect(computeAgentMode(critical, 'analyst')).toEqual({ kind: 'normal' });
    expect(computeAgentMode(critical, 'ledger')).toEqual({ kind: 'normal' });
  });

  it('never_pause is hardcoded even if the file omits it', () => {
    const noList: ThrottleState = { ...critical, never_pause: [] };
    expect(computeAgentMode(noList, 'sam')).toEqual({ kind: 'normal' });
    expect(computeAgentMode(noList, 'analyst')).toEqual({ kind: 'normal' });
  });

  it('everyone else -> widen at the multiplier', () => {
    expect(computeAgentMode(critical, 'nika')).toEqual({ kind: 'widen', multiplier: 2 });
    expect(computeAgentMode(critical, 'nika-agent-engineer')).toEqual({ kind: 'widen', multiplier: 2 });
  });

  it('widen disabled -> normal (paused_agents still paused)', () => {
    const noWiden: ThrottleState = { ...critical, actions: { widen_noncritical_cron_intervals: false } };
    expect(computeAgentMode(noWiden, 'nika')).toEqual({ kind: 'normal' });
    expect(computeAgentMode(noWiden, 'liam')).toEqual({ kind: 'paused' });
  });

  it('multiplier <= 1 -> normal (no-op widen)', () => {
    const m1: ThrottleState = { ...critical, actions: { widen_noncritical_cron_intervals: true, widen_multiplier: 1 } };
    expect(computeAgentMode(m1, 'nika')).toEqual({ kind: 'normal' });
  });
});

describe('livenessOverrideFor', () => {
  it('new_interval = beat × mult; flag = +1, escalate = +4 (4h beat, ×2)', () => {
    expect(livenessOverrideFor(4, critical)).toEqual({ flag_hours: 9, escalate_hours: 12 });
  });
  it('6h beat ×2 -> flag 13, escalate 16', () => {
    expect(livenessOverrideFor(6, critical)).toEqual({ flag_hours: 13, escalate_hours: 16 });
  });
});
