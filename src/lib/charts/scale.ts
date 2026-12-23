/** Round axis values from zero that reach the highest number. Counts never get half steps. */
export function ticksFor(highest: number, wanted = 4): number[] {
	const rough = Math.max(highest, 1) / wanted;
	const power = 10 ** Math.floor(Math.log10(rough));
	const step = Math.max(1, [1, 2, 5, 10].find((factor) => factor * power >= rough)! * power);
	const top = Math.max(Math.ceil(highest / step), 1) * step;
	return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
}

/** Which days get a label: as many as fit, the last one always among them. */
export function labelledDays(count: number, width: number, room = 64): Set<number> {
	const every = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / room))));
	const chosen = new Set<number>();
	for (let index = count - 1; index >= 0; index -= every) chosen.add(index);
	return chosen;
}
