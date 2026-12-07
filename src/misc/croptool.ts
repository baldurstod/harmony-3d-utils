import { ShortcutHandler } from 'harmony-browser-utils';
import { createElement, createShadowRoot, hide, show } from 'harmony-ui';
import cropToolCSS from '../css/croptool.css';

export enum MoveHandle {
	Top = 1,
	Right = 2,
	Bottom = 4,
	Left = 8,
}

export type CropToolButton = {
	content: HTMLOrSVGImageElement;
	action: string;
}

export type CropToolParams = {
	buttons?: CropToolButton[];
	/**
	 * Enable default action when the escape button is pressed. Default to true.
	 */
	enableEscape?: boolean;
	/**
	 * Enable default action when the enter button is pressed. Default to true.
	 */
	enableEnter?: boolean;
}

export type CropToolEvents =
	'toolbarclick'
	| 'cropend'
	| 'cancel'
	| 'enter'
	;

export type CropToolToolbarEvent = {
	/**
	 * The action of the clicked button.
	 */
	action: string;
} & CropToolSizeEvent;

export type CropToolSizeEvent = {
	left: number;
	right: number;
	width: number;
	top: number;
	bottom: number;
	height: number;
};

// Same as CustomEventInit with required detail
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface CropToolEventInit<T = any> extends EventInit {
	detail: T;
}

export class CropTool {
	readonly #eventTarget = new EventTarget();
	#htmlElement?: HTMLElement;
	#htmlCrop?: HTMLElement;
	#htmlToolbar?: HTMLElement;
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
	#params: CropToolParams;
	#canvasRect = new DOMRect();
	#escapeHandler = () => {
		if (this.#params.enableEscape === false) {
			return;
		}
		this.hide();
		this.#dispatchSizeEvent('cancel');
	};
	#enterHandler = () => {
		if (this.#params.enableEnter === false) {
			return;
		}
		this.hide();
		this.#dispatchSizeEvent('enter');
	};

	static {
		ShortcutHandler.addShortcut('window', 'croptool.escape', 'Escape');
		ShortcutHandler.addShortcut('window', 'croptool.enter', 'Enter');
	}

	constructor(params: CropToolParams = {}) {
		this.#params = params;
		const callback: ResizeObserverCallback = () => {
			this.#updateCanvasSize();
		};
		this.#resizeObserver = new ResizeObserver(callback);
		ShortcutHandler.addEventListener('croptool.escape', this.#escapeHandler);
		ShortcutHandler.addEventListener('croptool.enter', this.#enterHandler);
	}

	delete() {
		ShortcutHandler.removeEventListener('croptool.escape', this.#escapeHandler);
		ShortcutHandler.removeEventListener('croptool.enter', this.#enterHandler);
		if (this.#canvas) {
			this.#resizeObserver.unobserve(this.#canvas);
		}
	}

	#updateCanvasSize(): void {
		if (!this.#canvas || !this.#htmlElement) {
			return;
		}
		this.#canvasRect = this.#canvas!.getBoundingClientRect();

		this.#htmlElement.style.left = `${this.#canvasRect.left}px`;
		this.#htmlElement.style.top = `${this.#canvasRect.top}px`;
		this.#htmlElement.style.width = `${this.#canvasRect.width}px`;
		this.#htmlElement.style.height = `${this.#canvasRect.height}px`;

		this.#updatePos();
	}

	setCanvas(canvas: HTMLCanvasElement): void {
		if (this.#canvas) {
			this.#resizeObserver.unobserve(this.#canvas);
		}
		this.#canvas = canvas;
		this.#resizeObserver.observe(this.#canvas);
		this.#updateCanvasSize();
	}

	#initHTML(): void {
		if (this.#htmlElement) {
			return;
		}

		this.#htmlElement = createShadowRoot('div', {
			adoptStyle: cropToolCSS,
			parent: document.body,
			hidden: true,
			childs: [
				this.#htmlCrop = createElement('div', {
					class: 'selector',
				}),
				this.#htmlToolbar = createElement('div', {
					class: 'toolbar',
				}),
			],
			draggable: true,
			$dragstart: (event) => {
				// Hide the dragged copy
				hide(this.#htmlCrop);
				// Show the selection again after a short while
				requestAnimationFrame(() => show(this.#htmlCrop));

				// Hide the toolbar while dragging
				hide(this.#htmlToolbar);

				this.#dragging = true;
				this.#setStartDragPos(event.clientX, event.clientY);

				this.#htmlCrop!.style.left = `${event.clientX}px`;
				this.#htmlCrop!.style.top = `${event.clientY}px`;
				this.#htmlCrop!.style.width = '0px';
				this.#htmlCrop!.style.height = '0px';
			},
			$dragover: event => this.#handleDrag(event),
			$dragend: event => {
				this.#handleDrag(event);
				this.#dragging = false;
				show(this.#htmlToolbar);
				this.#dispatchSizeEvent('cropend');
			},
			$mousemove: event => this.#handleMouseMove(event),
		}).host as HTMLElement;

		this.#params.buttons?.forEach(button => {
			createElement('div', {
				parent: this.#htmlToolbar,
				class: 'button',
				child: button.content,
				$click: () => this.#dispatchEvent('toolbarclick', {
					detail: {
						action: button.action,
						left: this.#left,
						right: this.#left + this.#width,
						width: this.#width,
						top: this.#top,
						bottom: this.#top + this.#height,
						height: this.#height,
					}
				}),
			});
		});
	}

	#dispatchSizeEvent(type: 'cropend' | 'cancel' | 'enter'): void {
		this.#dispatchEvent(type, {
			detail: {
				left: this.#left,
				right: this.#left + this.#width,
				width: this.#width,
				top: this.#top,
				bottom: this.#top + this.#height,
				height: this.#height,
			} as CropToolSizeEvent,
		});
	}

	display(params?: { left?: number, top?: number, width?: number, height?: number, }): void {
		const left = params?.left;
		const top = params?.top;
		const width = params?.width;
		const height = params?.height;
		if (left !== undefined) {
			this.#left = left;
			this.#startDragPos[0] = left;
		}
		if (top !== undefined) {
			this.#top = top;
			this.#startDragPos[1] = top;
		}
		if (width !== undefined) {
			this.#width = width;
			this.#endDragPos[0] = this.#startDragPos[0] + width;
		}
		if (height !== undefined) {
			this.#height = height;
			this.#endDragPos[1] = this.#startDragPos[1] + height;
		}

		this.#initHTML();
		show(this.#htmlElement);
		this.#updateCanvasSize();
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


		this.#canvasRect.left

		if (Math.abs(event.clientX - this.#left - this.#canvasRect.left) < 10) {
			this.#htmlElement!.style.cursor = 'col-resize';
			handle += MoveHandle.Left;
		}

		if (Math.abs(event.clientX - (this.#left + this.#width) - this.#canvasRect.left) < 10) {
			this.#htmlElement!.style.cursor = 'col-resize';
			handle += MoveHandle.Right;
		}

		if (Math.abs(event.clientY - this.#top - this.#canvasRect.top) < 10) {
			this.#htmlElement!.style.cursor = 'row-resize';
			handle += MoveHandle.Top;
		}

		if (Math.abs(event.clientY - (this.#top + this.#height) - this.#canvasRect.top) < 10) {
			this.#htmlElement!.style.cursor = 'row-resize';
			handle += MoveHandle.Bottom;
		}

		this.#moveHandle = handle;
	}

	#handleDrag(event: DragEvent): void {
		event.preventDefault();
		if (!this.#dragging) {
			return;
		}

		this.#setEndDragPos(event.clientX, event.clientY);

		const minX = Math.min(this.#startDragPos[0], this.#endDragPos[0]);
		const minY = Math.min(this.#startDragPos[1], this.#endDragPos[1]);

		const maxX = Math.max(this.#startDragPos[0], this.#endDragPos[0]);
		const maxY = Math.max(this.#startDragPos[1], this.#endDragPos[1]);

		this.#left = minX - (this.#canvasRect.left ?? 0);
		this.#top = minY - (this.#canvasRect.top ?? 0);
		this.#width = maxX - minX;
		this.#height = maxY - minY;
		this.#updatePos();
	}

	#updatePos(): void {
		this.#htmlCrop!.style.left = `${this.#left - this.#borderSize}px`;
		this.#htmlCrop!.style.top = `${this.#top - this.#borderSize}px`;

		this.#htmlCrop!.style.width = `${this.#width + 2 * this.#borderSize}px`;
		this.#htmlCrop!.style.height = `${this.#height + 2 * this.#borderSize}px`;

		this.#htmlToolbar!.style.right = `${this.#canvasRect.width - (this.#left + this.#width)}px`;
		this.#htmlToolbar!.style.top = `${this.#top}px`;
	}

	addEventListener(type: 'toolbarclick', callback: (evt: CustomEvent<CropToolToolbarEvent>) => void, options?: AddEventListenerOptions | boolean): void;
	addEventListener(type: 'cropend', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
	addEventListener(type: 'cancel', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
	addEventListener(type: 'enter', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
	addEventListener(type: CropToolEvents, callback: (evt: CustomEvent) => void, options?: AddEventListenerOptions | boolean): void {
		this.#eventTarget.addEventListener(type, callback as (evt: Event) => void, options);
	}

	#dispatchEvent(type: 'toolbarclick', options: CropToolEventInit<CropToolToolbarEvent>): boolean;
	#dispatchEvent(type: 'cropend' | 'cancel' | 'enter', options: CropToolEventInit<CropToolSizeEvent>): boolean;
	#dispatchEvent<T>(type: CropToolEvents, options?: CustomEventInit<T>): boolean {
		return this.#eventTarget.dispatchEvent(new CustomEvent<T>(type, options));
	}

	removeEventListener(type: CropToolEvents, callback: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean): void {
		this.#eventTarget.removeEventListener(type, callback, options);
	}
}
