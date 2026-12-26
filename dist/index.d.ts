import { AnimatedTexture } from 'harmony-3d';
import { CreateElementChildOption } from 'harmony-ui';
import { HTMLHarmonyInfoBoxElementType } from 'harmony-ui';
import { MyEventTarget } from 'harmony-utils';
import { Node as Node_2 } from 'harmony-3d';
import { NodeImageEditor } from 'harmony-3d';
import { NodeImageEditorGui } from 'harmony-3d';
import { Repository } from 'harmony-3d';
import { RepositoryEntry } from 'harmony-3d';
import { RepositoryFilter } from 'harmony-3d';
import { Source1ModelInstance } from 'harmony-3d';
import { StaticEventTarget } from 'harmony-utils';
import { Texture } from 'harmony-3d';
import { Tf2ItemId } from 'harmony-tf2-utils';
import { Timeline } from 'harmony-3d';
import { UniformRandomStream } from 'harmony-tf2-utils';

export declare const ACE_EDITOR_URI = "https://cdnjs.cloudflare.com/ajax/libs/ace/1.4.12/ace.js";

export declare type AddWarpaintEvent = {
    p1: number;
    p2: number;
    p3: string;
    p4: string;
};

export declare type CombinePaintResult = {
    texture: AnimatedTexture;
    materialOverride: string;
};

export declare class CropTool {
    #private;
    constructor(params?: CropToolParams);
    delete(): void;
    setCanvas(canvas: HTMLCanvasElement): void;
    /**
     * Display the crop tool.
     * @param params An optional object containing the left, top, width and height of the tool.
     */
    display(params?: {
        left?: number;
        top?: number;
        width?: number;
        height?: number;
        /** Reset the buttons to their initial state. Default to false. */
        resetButtons?: boolean;
    }): void;
    /**
     * Hide the crop tool.
     */
    hide(): void;
    /**
     * Display a single button.
     * @param name The name of the button to display, as defined in the buttons option.
     */
    displayButton(name: string): void;
    /**
     * Hide a single button.
     * @param name The name of the button to hide, as defined in the buttons option.
     */
    hideButton(name: string): void;
    /**
     * Display several buttons.
     * @param names An array containing the names of the button to display, as defined in the buttons option.
     */
    displayButtons(names: string[]): void;
    /**
     * Hide several buttons.
     * @param names An array containing the names of the button to hide, as defined in the buttons option.
     */
    hideButtons(names: string[]): void;
    /**
     * Display all buttons.
     */
    displayAllButtons(): void;
    /**
     * Hide all buttons.
     */
    hideAllButtons(): void;
    /**
     * Reset buttons to their initial state.
     */
    resetAllButtons(): void;
    getButton(name: string): HTMLElement | undefined;
    disableInput(): void;
    enableInput(): void;
    adoptStyleSheet(styleSheet: CSSStyleSheet): void;
    addEventListener(type: 'toolbarclick', callback: (evt: CustomEvent<CropToolToolbarEvent>) => void, options?: AddEventListenerOptions | boolean): void;
    addEventListener(type: 'cropend', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
    addEventListener(type: 'cancel', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
    addEventListener(type: 'enter', callback: (evt: CustomEvent<CropToolSizeEvent>) => void, options?: AddEventListenerOptions | boolean): void;
    removeEventListener(type: CropToolEvents, callback: EventListenerOrEventListenerObject | null, options?: EventListenerOptions | boolean): void;
}

export declare type CropToolButton = {
    /** Button name. */
    name: string;
    /** Button image. */
    img: HTMLOrSVGImageElement;
    /** Action associated with this button. This will be used in the toolbarclick event. */
    /** Hide the button. Default to false. */
    hidden?: boolean;
};

export declare interface CropToolEventInit<T = any> extends EventInit {
    detail: T;
}

export declare type CropToolEvents = 'toolbarclick' | 'cropend' | 'cancel' | 'enter';

export declare type CropToolParams = {
    buttons?: CropToolButton[];
    /**
     * Enable default action when the escape button is pressed. Default to true.
     */
    enableEscape?: boolean;
    /**
     * Enable default action when the enter button is pressed. Default to true.
     */
    enableEnter?: boolean;
    adoptStyle?: string;
    adoptStyleSheet?: CSSStyleSheet;
};

export declare type CropToolSizeEvent = {
    left: number;
    right: number;
    width: number;
    top: number;
    bottom: number;
    height: number;
};

export declare type CropToolToolbarEvent = {
    /**
     * The name of the clicked button.
     */
    name: string;
} & CropToolSizeEvent;

export declare function defineRepository(): void;

export declare function defineRepositoryEntry(): void;

export declare function defineTimelineElement(): void;

export declare type EntryCreated = {
    entry: RepositoryEntry;
    view: HTMLRepositoryEntryElement;
};

export declare class HTMLRepositoryElement extends HTMLElement {
    #private;
    constructor();
    setRepository(repository?: Repository): void;
    setFilter(filter?: RepositoryFilter): void;
    setDisplayMode(mode: RepositoryDisplayMode): void;
    adoptStyleSheet(styleSheet: CSSStyleSheet): void;
    attributeChangedCallback(name: string, oldValue: string, newValue: string): void;
    static get observedAttributes(): string[];
}

export declare class HTMLRepositoryEntryElement extends HTMLElement {
    #private;
    constructor();
    setRepositoryEntry(repositoryEntry?: RepositoryEntry): void;
}

export declare class HTMLTimelineElement extends HTMLElement {
    #private;
    constructor();
    setTimeline(timeline?: Timeline): void;
    setTimeOffset(offset: number): void;
}

export declare enum MoveHandle {
    Top = 1,
    Right = 2,
    Bottom = 4,
    Left = 8
}

export declare function registerPyodideModule(name: string, module: any): void;

export declare enum RepositoryDisplayMode {
    Flat = "flat",
    Tree = "tree"
}

export declare class ScriptEditor extends MyEventTarget {
    #private;
    constructor();
    get htmlElement(): HTMLElement;
    initEditor(options?: ScriptEditorOptions): void;
    addInfo(type: HTMLHarmonyInfoBoxElementType, children: CreateElementChildOption[]): void;
    setAnnotations(): void;
}

export declare interface ScriptEditorOptions {
    aceUrl?: string;
}

export declare class Stage {
    #private;
    texturePath: string;
    specularTexturePath: string;
    node: Node_2;
    constructor(node: Node_2);
    computeRandomValues(currentIndexObject: {
        currentIndex: number;
    }, pRNGs: UniformRandomStream[], nRNGCount: number): void;
    computeRandomValuesThis(s: UniformRandomStream): boolean;
    set firstChild(stage: Stage | null);
    get firstChild(): Stage | null;
    set nextSibling(stage: Stage | null);
    get nextSibling(): Stage | null;
    appendChildren(children: Stage[]): void;
    get displayName(): string;
    toString(tabs?: string): string;
    linkNodes(): void;
    _setupTextures(): Promise<void>;
    setupTextures(): Promise<void>;
    static getTexture(texturePath: string, def?: Texture): Promise<Texture | null>;
    static getSpecularTexture(specularTexturePath: string): Promise<Texture | null>;
}

export declare class TextureCombiner {
    #private;
    static paintIds: {};
    static nodeImageEditor: NodeImageEditor;
    static variables: any;
    static setTextureSize(textureSize: number): void;
    static _getDefindex(CMsgProtoDefID: any): Promise<any>;
    static combinePaint(warpaintDefId: number, wearLevel: number, weaponDefIndex: Tf2ItemId, team: number, seed: bigint | undefined, updatePreview: boolean, textureSize?: number): Promise<CombinePaintResult | null>;
}

export declare const TextureCombinerEventTarget: EventTarget;

export declare type WarpaintDoneEvent = {
    warpaintDefId: number;
    wearLevel: number;
    weaponDefIndex: Tf2ItemId;
    seed: bigint;
    node: Node_2;
};

export declare class WarpaintEditor {
    #private;
    static init(container: HTMLElement | ShadowRoot): void;
    static getGui(): NodeImageEditorGui;
}

export declare class WeaponManager extends StaticEventTarget {
    #private;
    static weapons: {};
    static collections: {};
    static weaponName: string;
    static warpaintName: string;
    static asyncRequestId: number;
    static protoDefs: null;
    static shouldRequestItems: boolean;
    static itemsDef: null;
    static itemsReady: boolean;
    static containerPerWeapon: Record<string, HTMLElement>;
    static currentItem?: WeaponManagerItem;
    static weaponId: number;
    static initWarpaintDefinitions(url: string): Promise<void>;
    static refreshWarpaintDefinitions(): Promise<void>;
    static initView(container?: HTMLElement): void;
    static getItemList(cMsgWarpaintDefinition: any): any;
    static refreshWarpaint(item: WeaponManagerItem, clearQueue?: boolean): void;
}

export declare enum WeaponManagerEvents {
    AddWarpaint = "addwarpaint",
    Started = "started",
    Success = "success",
    Failure = "failure"
}

export declare interface WeaponManagerItem {
    id: Tf2ItemId;
    warpaintId: number;
    warpaintWear: number;
    warpaintSeed: bigint;
    model: Source1ModelInstance | null;
    userData?: any;
    team: number;
    textureSize?: number;
    updatePreview: boolean;
}

export { }
