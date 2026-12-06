import { createElement, createShadowRoot, hide, show } from "harmony-ui";

export enum MoveHandle {
	Top = 1,
	Right = 2,
	Bottom = 4,
	Left = 8,
}

export class CropTool {
	#htmlElement?: HTMLElement;
	#htmlCrop?: HTMLElement;
	#canvas?: HTMLCanvasElement;
	#resizeObserver: ResizeObserver;
	#left = 0;
	#top = 0;
	#width = 0;
	#height = 0;
	#dragging = false;
	#startDragPos: [number, number] = [0, 0];
	#endDragPos: [number, number] = [0, 0];
	#borderSize = 5;
	#moveHandle: number = 0;

	constructor() {
		const callback: ResizeObserverCallback = (entries) => {
			entries.forEach((entry) => {
				if (!this.#canvas || !this.#htmlElement) {
					return;
				}
				const rect = this.#canvas!.getBoundingClientRect();
				const centerH = (rect.left + rect.right) / 2;
				const centerV = (rect.top + rect.bottom) / 2;


				this.#htmlElement.style.left = `${rect.left}px`;
				this.#htmlElement.style.top = `${rect.top}px`;
				this.#htmlElement.style.width = `${rect.width}px`;
				this.#htmlElement.style.height = `${rect.height}px`;

				this.#updatePos();
			});
		};
		this.#resizeObserver = new ResizeObserver(callback);
	}

	setCanvas(canvas: HTMLCanvasElement): void {
		if (this.#canvas) {
			this.#resizeObserver.unobserve(this.#canvas);
		}
		this.#canvas = canvas;
		this.#resizeObserver.observe(this.#canvas);
	}

	#initHTML(): void {
		if (this.#htmlElement) {
			return;
		}

		this.#htmlElement = createShadowRoot('div', {
			parent: document.body,
			child: this.#htmlCrop = createElement('div', {
				style: 'position:absolute;top:0;left:0;opacity:0.5;border: 5px dashed;box-sizing: border-box;',
			}),
			draggable: true,
			style: 'position:absolute;top:0;left:0;z-index: 100000;pointer-events:all;',
			$dragstart: (event) => {

				/*
				if (this.#moveHandle !== 0) {
					event.preventDefault();
					return;
				}
				*/

				// Hide the dragged copy
				hide(this.#htmlCrop);
				requestAnimationFrame(() => show(this.#htmlCrop));

				this.#dragging = true;
				this.#setStartDragPos(event.clientX, event.clientY);

				this.#htmlCrop!.style.left = `${event.clientX}px`;
				this.#htmlCrop!.style.top = `${event.clientY}px`;
				this.#htmlCrop!.style.width = '0px';
				this.#htmlCrop!.style.height = '0px';
			},
			$dragover: (event) => {
				event.preventDefault();
				if (!this.#dragging) {
					return;
				}

				this.#setEndDragPos(event.clientX, event.clientY);

				const minX = Math.min(this.#startDragPos[0], this.#endDragPos[0]);
				const minY = Math.min(this.#startDragPos[1], this.#endDragPos[1]);

				const maxX = Math.max(this.#startDragPos[0], this.#endDragPos[0]);
				const maxY = Math.max(this.#startDragPos[1], this.#endDragPos[1]);

				this.#left = minX;
				this.#top = minY;
				this.#width = maxX - minX;
				this.#height = maxY - minY;
				this.#updatePos();
			},
			$dragend: () => {
				this.#dragging = false;
			},
			$mousemove: event => this.#handleMouseMove(event),
		}).host as HTMLElement;
	}

	display(): void {
		this.#initHTML();
		show(this.#htmlElement);
	}

	hide(): void {
		hide(this.#htmlElement);
	}

	#setStartDragPos(x: number, y: number): void {
		if (this.#moveHandle === 0) {
			// No handle selected
			this.#startDragPos[0] = x;
			this.#startDragPos[1] = y;
		} else {
			// Handle selected: drag accordingly
			const startX = this.#startDragPos[0];
			const endX = this.#endDragPos[0];
			const startY = this.#startDragPos[1];
			const endY = this.#endDragPos[1];

			if ((this.#moveHandle & MoveHandle.Top) === MoveHandle.Top) {
				this.#startDragPos[1] = Math.max(startY, endY);
				this.#endDragPos[1] = Math.min(startY, endY);
			}
			if ((this.#moveHandle & MoveHandle.Bottom) === MoveHandle.Bottom) {
				this.#startDragPos[1] = Math.min(startY, endY);
				this.#endDragPos[1] = Math.max(startY, endY);
			}
			if ((this.#moveHandle & MoveHandle.Left) === MoveHandle.Left) {
				this.#startDragPos[0] = Math.max(startX, endX);
				this.#endDragPos[0] = Math.min(startX, endX);
			}
			if ((this.#moveHandle & MoveHandle.Right) === MoveHandle.Right) {
				this.#startDragPos[0] = Math.min(startX, endX);
				this.#endDragPos[0] = Math.max(startX, endX);
			}
		}
	}

	#setEndDragPos(x: number, y: number): void {
		if (this.#moveHandle === 0) {
			this.#endDragPos[0] = x;
			this.#endDragPos[1] = y;
		} else {
			// Move the tool depending on the selected handle
			if (((this.#moveHandle & MoveHandle.Top) === MoveHandle.Top)
				|| ((this.#moveHandle & MoveHandle.Bottom) === MoveHandle.Bottom)
			) {
				this.#endDragPos[1] = y;
			}
			if (((this.#moveHandle & MoveHandle.Right) === MoveHandle.Right)
				|| ((this.#moveHandle & MoveHandle.Left) === MoveHandle.Left)
			) {
				this.#endDragPos[0] = x;
			}
		}
	}

	#handleMouseMove(event: MouseEvent): void {
		if (this.#dragging) {
			return;
		}
		this.#htmlElement!.style.cursor = '';

		let handle = 0;

		if (Math.abs(event.clientX - this.#left) < 10) {
			this.#htmlElement!.style.cursor = 'col-resize';
			handle += MoveHandle.Left;
		}

		if (Math.abs(event.clientX - (this.#left + this.#width)) < 10) {
			this.#htmlElement!.style.cursor = 'col-resize';
			handle += MoveHandle.Right;
		}

		if (Math.abs(event.clientY - this.#top) < 10) {
			this.#htmlElement!.style.cursor = 'row-resize';
			handle += MoveHandle.Top;
		}

		if (Math.abs(event.clientY - (this.#top + this.#height)) < 10) {
			this.#htmlElement!.style.cursor = 'row-resize';
			handle += MoveHandle.Bottom;
		}

		this.#moveHandle = handle;
	}

	#updatePos(): void {
		this.#htmlCrop!.style.left = `${this.#left - this.#borderSize}px`;
		this.#htmlCrop!.style.top = `${this.#top - this.#borderSize}px`;

		this.#htmlCrop!.style.width = `${this.#width + 2 * this.#borderSize}px`;
		this.#htmlCrop!.style.height = `${this.#height + 2 * this.#borderSize}px`;
	}
}
