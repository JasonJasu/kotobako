export function nextInterval(card: { interval: number; ease_factor: number; repetitions: number }, quality: number): string {
	let { interval, ease_factor, repetitions } = card;
	if (quality < 3) return '1d';
	if (repetitions === 0) interval = 1;
	else if (repetitions === 1) interval = 6;
	else interval = Math.round(interval * ease_factor);
	if (quality === 5) interval = Math.round(interval * 1.3);
	return interval < 7 ? `${interval}d` : interval < 30 ? `${Math.round(interval/7)}w` : `${Math.round(interval/30)}mo`;
}
