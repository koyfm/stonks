import type { SettingUnit } from '#lib/settings.ts';
import { Archive, Clock, DollarSign, Layers } from '@lucide/svelte';
import type { Component } from 'svelte';
import Rep from './Rep.svelte';

export const unitIcons: Record<SettingUnit, Component<{ class?: string }>> = {
	credits: DollarSign,
	reputation: Rep,
	hours: Clock,
	backups: Archive,
	shares: Layers
};
