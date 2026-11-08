<script>
	import { app } from '../state/app.svelte.js';
	import { motion } from '../state/settings.svelte.js';

	/** @type {HTMLCanvasElement} */
	let canvas;
	/** @type {any[]} */
	let parts = [];
	let raf = 0;
	let last = 0;

	const COLORS = ['#f6c454', '#ffdf8e', '#34d399', '#7cc4ff', '#f472b6', '#c4a5ff', '#ffffff'];

	function burst() {
		if (!canvas || motion.reduced) return;
		const w = innerWidth;
		const h = innerHeight;
		for (let side = 0; side < 2; side++) {
			for (let i = 0; i < 90; i++) {
				const left = side === 0;
				parts.push({
					x: left ? -10 : w + 10,
					y: h * (0.55 + Math.random() * 0.2),
					vx: (left ? 1 : -1) * (5 + Math.random() * 9),
					vy: -(9 + Math.random() * 10),
					r: 4 + Math.random() * 5,
					rot: Math.random() * Math.PI,
					vr: (Math.random() - 0.5) * 0.4,
					color: COLORS[(Math.random() * COLORS.length) | 0],
					shape: Math.random() < 0.3 ? 1 : 0,
					life: 0,
					max: 2600 + Math.random() * 1200
				});
			}
		}
		if (!raf) {
			last = performance.now();
			raf = requestAnimationFrame(frame);
		}
	}

	/** @param {number} now */
	function frame(now) {
		const dt = Math.min(40, now - last);
		last = now;
		const dpr = Math.min(devicePixelRatio || 1, 2);
		const w = innerWidth;
		const h = innerHeight;
		if (canvas.width !== Math.round(w * dpr)) {
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
		}
		const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);
		const k = dt / 16;
		parts = parts.filter((p) => (p.life += dt) < p.max && p.y < h + 40);
		for (const p of parts) {
			p.vy += 0.32 * k;
			p.vx *= Math.pow(0.985, k);
			p.vy *= Math.pow(0.99, k);
			p.x += p.vx * k;
			p.y += p.vy * k;
			p.rot += p.vr * k;
			const fade = Math.min(1, (p.max - p.life) / 500);
			ctx.save();
			ctx.globalAlpha = fade;
			ctx.translate(p.x, p.y);
			ctx.rotate(p.rot);
			ctx.scale(1, Math.cos(p.life / 120 + p.rot));
			ctx.fillStyle = p.color;
			if (p.shape) {
				ctx.beginPath();
				ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2);
				ctx.fill();
			} else ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
			ctx.restore();
		}
		if (parts.length) raf = requestAnimationFrame(frame);
		else {
			raf = 0;
			ctx.clearRect(0, 0, w, h);
		}
	}

	let seen = app.confetti;
	$effect(() => {
		if (app.confetti !== seen) {
			seen = app.confetti;
			burst();
		}
	});
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 70;
	}
</style>
