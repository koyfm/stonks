import type { SettingUnit } from '#lib/settings.ts';
import { Archive, Clock, Layers } from '@lucide/svelte';
import type { Component } from 'svelte';
import Gem from './Gem.svelte';
import Rep from './Rep.svelte';

export const unitIcons: Record<SettingUnit, Component<{ class?: string }>> = {
	credits: Gem,
	reputation: Rep,
	hours: Clock,
	backups: Archive,
	shares: Layers
};
