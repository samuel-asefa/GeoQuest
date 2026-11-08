import MapPin from '@lucide/svelte/icons/map-pin';
import Landmark from '@lucide/svelte/icons/landmark';
import Flag from '@lucide/svelte/icons/flag';
import Type from '@lucide/svelte/icons/type';
import Keyboard from '@lucide/svelte/icons/keyboard';
import Zap from '@lucide/svelte/icons/zap';
import Shapes from '@lucide/svelte/icons/shapes';

/** Icon component for each game mode. */
export const MODE_ICONS = {
	find: MapPin,
	capitals: Landmark,
	flags: Flag,
	name: Type,
	capitalType: Keyboard,
	flagChoice: Zap,
	shapes: Shapes
};
