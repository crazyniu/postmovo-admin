<script lang="ts">
	/**
	 * Threads of light that run into the box in the middle and fan out behind it, with a spark on
	 * its way along some of them. Drawn in the browser, so it is sharp on every screen; it stands
	 * still for people who asked their computer for less motion.
	 */
	const COUNT = 54;
	const STEPS = 72;
	const SPARKS = 16;

	function draw(canvas: HTMLCanvasElement) {
		const paint = canvas.getContext('2d')!;
		const still = matchMedia('(prefers-reduced-motion: reduce)');
		let width = 0;
		let height = 0;
		/** The threads run along the longer side of the screen. */
		let long = 0;
		let across = 0;
		let upright = false;
		let frame = 0;
		let last = 0;

		const sparks = Array.from({ length: SPARKS }, (_, index) => ({
			thread: (index * 37) % COUNT,
			start: (index * 0.618) % 1,
			speed: 0.035 + ((index * 0.37) % 1) * 0.045
		}));

		/** Where a thread is across the screen at a point along it, both from 0 to 1. */
		function place(thread: number, along: number, time: number): number {
			const side = thread / (COUNT - 1) - 0.5;
			const far = Math.abs(along - 0.5) * 2;
			const fan = 0.07 + 1.5 * far ** 1.9;
			const wave =
				Math.sin(along * 5.2 + time * 0.22 + thread * 0.055) * 0.075 * (0.25 + far) +
				Math.sin(along * 9.1 - time * 0.16 + thread * 0.11) * 0.03 * far;
			return 0.5 + side * fan + wave;
		}
		const point = (along: number, over: number): [number, number] =>
			upright ? [over * across, along * long] : [along * long, over * across];

		function picture(time: number) {
			paint.clearRect(0, 0, width, height);
			paint.lineWidth = 1;
			for (let thread = 0; thread < COUNT; thread++) {
				const middle = 1 - Math.abs(thread / (COUNT - 1) - 0.5) * 2;
				const light = upright
					? paint.createLinearGradient(0, 0, 0, long)
					: paint.createLinearGradient(0, 0, long, 0);
				const strong = 0.2 + middle * 0.38;
				light.addColorStop(0, `rgb(122 72 230 / ${strong * 0.12})`);
				light.addColorStop(0.32, `rgb(150 108 246 / ${strong})`);
				light.addColorStop(0.5, `rgb(214 198 255 / ${strong * 1.25})`);
				light.addColorStop(0.68, `rgb(150 108 246 / ${strong})`);
				light.addColorStop(1, `rgb(122 72 230 / ${strong * 0.12})`);
				paint.strokeStyle = light;
				paint.beginPath();
				for (let step = 0; step <= STEPS; step++) {
					const along = step / STEPS;
					const [x, y] = point(along, place(thread, along, time));
					if (step === 0) paint.moveTo(x, y);
					else paint.lineTo(x, y);
				}
				paint.stroke();
			}
			for (const spark of sparks) {
				const along = (spark.start + time * spark.speed) % 1;
				const [x, y] = point(along, place(spark.thread, along, time));
				const seen = Math.sin(along * Math.PI);
				const glow = paint.createRadialGradient(x, y, 0, x, y, 9);
				glow.addColorStop(0, `rgb(240 232 255 / ${0.95 * seen})`);
				glow.addColorStop(0.18, `rgb(202 178 255 / ${0.7 * seen})`);
				glow.addColorStop(1, 'rgb(122 72 230 / 0)');
				paint.fillStyle = glow;
				paint.fillRect(x - 9, y - 9, 18, 18);
			}
		}
		function measure() {
			const density = Math.min(devicePixelRatio, 2);
			width = canvas.clientWidth;
			height = canvas.clientHeight;
			upright = height > width;
			long = upright ? height : width;
			across = upright ? width : height;
			canvas.width = width * density;
			canvas.height = height * density;
			paint.setTransform(density, 0, 0, density, 0, 0);
			picture(last / 1000);
		}
		function next(now: number) {
			// Thirty pictures a second look the same here and cost half as much.
			if (now - last > 32) {
				last = now;
				picture(now / 1000);
			}
			frame = requestAnimationFrame(next);
		}
		function begin() {
			cancelAnimationFrame(frame);
			if (!still.matches) frame = requestAnimationFrame(next);
		}
		const watcher = new ResizeObserver(measure);
		watcher.observe(canvas);
		still.addEventListener('change', begin);
		begin();
		return () => {
			cancelAnimationFrame(frame);
			watcher.disconnect();
			still.removeEventListener('change', begin);
		};
	}
</script>

<canvas {@attach draw} class="absolute inset-0 size-full" aria-hidden="true"></canvas>
