import { vec2 } from 'gl-matrix';
import { AnimatedTexture, DEFAULT_TEXTURE_SIZE, IntArrayNode, Node, NodeEventType, NodeImageEditor, NodeParamChangedEvent, NodeParamOrigin, Texture, TextureLookup } from 'harmony-3d';
import { getLegacyWarpaint, Tf2ItemId, UniformRandomStream, WarpaintDefinitions } from 'harmony-tf2-utils';
import { ApplyStickerStage, Sticker } from './stages/applysticker';
import { CombineStage } from './stages/combine';
import { Range } from './stages/parameters';
import { SelectStage, TEXTURE_LOOKUP_NODE } from './stages/select';
import { Stage } from './stages/stage';
import { TextureStage } from './stages/texture';

//const texturePathPrefixRemoveMe = '../gamecontent/tf2/materials/';//TODOv3 : put in constants

export const TextureCombinerEventTarget = new EventTarget();

export type WarpaintDoneEvent = {
	warpaintDefId: number,
	wearLevel: number,
	weaponDefIndex: Tf2ItemId,
	//outputTextureName: string,
	//outputTexture: Texture,
	seed: bigint,
	node: Node,
}

type Context = {
	team: number;
	textureSize: number;
}

type StageField = {
	variable: string;
	string: string;
}

export type CombinePaintResult = {
	texture: AnimatedTexture;
	materialOverride: string;
}

export class TextureCombiner {
	static #textureSize = DEFAULT_TEXTURE_SIZE;
	static paintIds = {};// TODO: turn to map ?
	static #imageExtension = '.vtf';
	static #textureApplyStickerNode = 'apply_sticker';
	static #lookupNodes = new Map();
	static nodeImageEditor = new NodeImageEditor();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static variables: any = {};

	static setTextureSize(textureSize: number): void {
		this.#textureSize = textureSize;
		this.nodeImageEditor.textureSize = textureSize;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static async _getDefindex(CMsgProtoDefID: any): Promise<any> {
		return WarpaintDefinitions.getDefinition(CMsgProtoDefID);
	}

	static async combinePaint(warpaintDefId: number, wearLevel: number, weaponDefIndex: Tf2ItemId/*, outputTextureName: string, outputTexture: Texture*/, team: number, seed = 0n, updatePreview: boolean, textureSize = this.#textureSize): Promise<CombinePaintResult | null> {
		this.#lookupNodes = new Map();

		const combinePaintFunction = async (resolve: (value: CombinePaintResult | null) => void): Promise<void> => {
			//let finalPromise;
			if (warpaintDefId != undefined && wearLevel != undefined && weaponDefIndex != undefined) {
				this.nodeImageEditor.removeAllNodes();
				this.nodeImageEditor.clearVariables();

				const warpaintDefinition = await this._getDefindex({ type: 9, defindex: warpaintDefId });
				if (warpaintDefinition) {
					let item = null;
					for (const itemDefinitionKey in warpaintDefinition) {
						const itemDefinitionPerItem = warpaintDefinition[itemDefinitionKey];
						const itemDefinitionTemplate = itemDefinitionPerItem.itemDefinitionTemplate ?? itemDefinitionPerItem.item_definition_template;
						if (itemDefinitionTemplate) {
							const itemDefinition = await this._getDefindex(itemDefinitionTemplate);
							if ((itemDefinition?.itemDefinitionIndex ?? itemDefinition?.item_definition_index) == weaponDefIndex) {
								item = itemDefinitionPerItem;
								break;
							}
						}
					}

					if (!item) {
						//For legacy warpaints
						const items = warpaintDefinition['item'];
						if (items) {
							for (const it of items) {
								const itemDefinition = await this._getDefindex(it.itemDefinitionTemplate ?? it.item_definition_template);
								if (getLegacyWarpaint(itemDefinition?.itemDefinitionIndex ?? itemDefinition?.item_definition_index) == weaponDefIndex) {
									item = it;
									break;
								}
							}
						}
					}

					if (item) {
						let template = warpaintDefinition.operationTemplate ?? warpaintDefinition.operation_template;// || item.itemDefinitionTemplate;
						if (!template) {
							const itemDefinitionTemplate = await this._getDefindex(item.itemDefinitionTemplate ?? item.item_definition_template);
							if (itemDefinitionTemplate && itemDefinitionTemplate.definition && itemDefinitionTemplate.definition[wearLevel]) {
								template = itemDefinitionTemplate.definition[wearLevel].operationTemplate ?? itemDefinitionTemplate.definition[wearLevel].operation_template;
							}
						}
						if (template) {
							const operationTemplate = await this._getDefindex(template);
							//console.error(operationTemplate);//removeme
							if (operationTemplate && (operationTemplate.operationNode ?? operationTemplate.operation_node)) {
								const materialOverride = await this.#setupVariables(warpaintDefinition, wearLevel, item);
								const stage = await this.#processOperationNode((operationTemplate.operationNode ?? operationTemplate.operation_node)[0], { team, textureSize });//top level node has 1 operation
								//console.error(stage.toString());
								(stage as Stage).linkNodes();


								function GetSeed(seed: bigint): [bigint, bigint] {
									const hilo: [bigint, bigint] = [BigInt(0), BigInt(0)];

									for (let i = 0n; i < 32n; ++i) {
										const i2 = 2n * i;
										for (let j = 0n; j < 2n; ++j) {
											hilo[Number(j)]! |= (seed & (1n << (i2 + j))) >> (i + j);
										}
									}
									return hilo;
								}

								const [hi, lo] = GetSeed(seed);
								const randomStreams = [new UniformRandomStream(Number(hi) << 0), new UniformRandomStream(Number(lo) << 0)];

								(stage as Stage).computeRandomValues({ currentIndex: 0 }, randomStreams, randomStreams.length);
								await (stage as Stage).setupTextures();
								const finalNode = (stage as Stage).node;
								finalNode.autoRedraw = true;
								//finalNode.getOutput('output')!._value = outputTexture;

								/*
																let processPixelArray = (pixelArray) => {
																	this.pixelArray = pixelArray;
																	if (outputTextureName) {
																		//Source1TextureManager.addInternalTexture(this.#textureSize, this.#textureSize, pixelArray, outputTextureName);
																		resolve(true);
																		return;
																	}
																	resolve(false);
																}*/
								//let pixelArray = await node.getOutput('output').pixelArray;
								//console.error(await node.toString());
								//processPixelArray(pixelArray);
								await finalNode.redraw({ updatePreview });

								const texture = new AnimatedTexture();// TODO: create a Texture instead ?
								texture.addFrame(0, finalNode.getOutput('output')!._value as Texture);

								TextureCombinerEventTarget.dispatchEvent(new CustomEvent<WarpaintDoneEvent>('paintdone', {
									detail: {
										warpaintDefId: warpaintDefId,
										wearLevel: wearLevel,
										weaponDefIndex: weaponDefIndex,
										//outputTextureName: outputTextureName,
										//outputTexture: outputTexture,
										seed: seed,
										node: finalNode,
									}
								}));
								resolve({ texture, materialOverride });
								return;
							}
						}
					}
					resolve(null);
				}
			} else {
				resolve(null);
			}
			/*if (!finalPromise) {
				resolve(false);
			}*/
		};

		const combinePaintPromise = new Promise<CombinePaintResult | null>(resolve => { void combinePaintFunction(resolve) });
		return combinePaintPromise;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static async #setupVariables(warpaintDefinition: any, wearLevel: number, item: any): Promise<string> {
		this.variables = {};
		let materialOverride = '';

		if (item) {
			if (item.data) {
				this.#addVariables(item.data.variable);
				materialOverride = item.data.materialOverride ?? '';
			}
			if (item.itemDefinitionTemplate ?? item.item_definition_template) {
				const itemDefinition = await this._getDefindex(item.itemDefinitionTemplate ?? item.item_definition_template)
				if (itemDefinition) {
					if (itemDefinition.definition && itemDefinition.definition[wearLevel]) {
						this.#addVariables(itemDefinition.definition[wearLevel].variable);
					}
					if (itemDefinition.header) {
						this.#addVariables2(itemDefinition.header.variables);
					}
				}
			}
		}

		if (warpaintDefinition.header) {
			this.#addVariables2(warpaintDefinition.header.variables);
		}

		return materialOverride;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #addVariables(variableArray: any[]): void {
		if (variableArray) {
			for (const v of variableArray) {
				//const v = variableArray[i];
				this.variables[v.variable] = v.string;
			}
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #addVariables2(variableArray: any[]): void {
		if (variableArray) {
			for (const v of variableArray) {
				//const v = variableArray[i];
				if ((v.inherit == false) || (this.variables[v.name] === undefined)) {
					this.variables[v.name] = v.value;
				}
			}
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static async #processOperationNodeArray(operationNodeArray: any[], context: Context/*, parentStage: Stage*/): Promise<Stage[]> {
		const chidren: Stage[] = [];
		for (const operationNode of operationNodeArray) {
			const child = await this.#processOperationNode(operationNode, context/*, parentStage*/);
			if (child instanceof Array) {
				chidren.push(...child);
			} else {
				if (child) {
					chidren.push(child);
				}
			}
		}
		return chidren;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #getStageName(stage: any): 'textureLookup' | 'combine_add' | 'combine_lerp' | 'multiply' | 'select' | 'applySticker' {
		switch (true) {
			case stage.textureLookup != undefined:
			case stage.texture_lookup != undefined:
				return 'textureLookup';
				break;
			case stage.combineAdd != undefined:
			case stage.combine_add != undefined:
				return 'combine_add';
				break;
			case stage.combineLerp != undefined:
			case stage.combine_lerp != undefined:
				return 'combine_lerp';
				break;
			case stage.combineMultiply != undefined:
			case stage.combine_multiply != undefined:
				return 'multiply';
				break;
			case stage.select != undefined:
				return 'select';
				break;
			case stage.applySticker != undefined:
			case stage.apply_sticker != undefined:
				return 'applySticker';
				break;
			default:
				throw new Error('Unsuported stage');
		}

	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static async #processOperationNode(operationNode: any, context: Context/*, parentStage: Stage/*, parentStage*//*, inputs*/): Promise<Stage | null | Stage[]> {
		let subStage: Stage | null = null;
		if (operationNode.stage) {
			const stage = operationNode.stage;
			let stage2 = null;
			let s;
			switch (true) {
				case stage.textureLookup != undefined:
				case stage.texture_lookup != undefined:
					s = stage.textureLookup ?? stage.texture_lookup;
					subStage = this.#processTextureStage(s, context);
					stage2 = s;
					break;
				case stage.combineAdd != undefined:
				case stage.combine_add != undefined:
				case stage.combineLerp != undefined:
				case stage.combine_lerp != undefined:
				case stage.combineMultiply != undefined:
				case stage.combine_multiply != undefined:
					s = stage.combineAdd || stage.combine_add || stage.combineLerp || stage.combine_lerp || stage.combineMultiply || stage.combine_multiply;
					subStage = this.#processCombineStage(s, this.#getStageName(stage), context);
					stage2 = s;
					break;
				case stage.select != undefined:
					s = stage.select;
					subStage = this.#processSelectStage(s, context);
					stage2 = s;
					break;
				case stage.applySticker != undefined:
				case stage.apply_sticker != undefined:
					s = stage.applySticker ?? stage.apply_sticker;
					subStage = this.#processApplyStickerStage(s, context);
					stage2 = s;
					break;
				default:
					throw new Error('Unsuported stage');
			}
			if (stage2.operationNode ?? stage2.operation_node) {
				const chidren = await this.#processOperationNodeArray(stage2.operationNode ?? stage2.operation_node, context/*, subStage/*, node*/);
				if (subStage) {
					subStage.appendChildren(chidren);
				}
			}

		} else if (operationNode.operationTemplate ?? operationNode.operation_template) {
			const template = await this._getDefindex(operationNode.operationTemplate ?? operationNode.operation_template);
			if (template && (template.operationNode ?? template.operation_node)) {
				//console.error('template.operationNode', template.operationNode.length, template.operationNode);
				const chidren = await this.#processOperationNodeArray(template.operationNode ?? template.operation_node, context/*, parentStage/*, node, inputs*/);
				return chidren;
			} else {
				throw new Error('Invalid template');
			}
		} else {
			throw new Error('Unsuported operationNode.operation_template');
		}
		/*
				if (false && subStage && node) {
					let input = inputs.next().value;
					console.error(input);
					node.setPredecessor(input, subNode, 'output');
				}*//* else {
console.error('node or subnode is null', node, subNode);
}*/
		return subStage;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #processCombineStage(stage: any, combineMode: string, context: Context): CombineStage | null {
		const node = this.nodeImageEditor.addNode(combineMode, { textureSize: context.textureSize });

		if (node) {
			return new CombineStage(node, combineMode);
		}

		return null;
	}
	/*
		async processCombineMultiplyStage(stage) {
			let node = this.nodeImageEditor.addNode('multiply');
			console.error('multiply');
			node.predecessorIndex = 0;
			/*if (stage.operationNode) {
				await this.#processOperationNodeArray(stage.operationNode, node);
			} else {
				throw 'Invalid stage';
			}* /
			return node;
		}

		async processCombineAddStage(stage) {
			let node = this.nodeImageEditor.addNode('combine_add');
			console.error('combine_add');
			node.predecessorIndex = 0;
			/*if (stage.operationNode) {
				await this.#processOperationNodeArray(stage.operationNode, node);
			} else {
				throw 'Invalid stage';
			}* /
			return node;
		}

		async processCombineLerpStage(stage) {
			let node = this.nodeImageEditor.addNode('combine_lerp');
			console.error('combine_lerp');
			node.predecessorIndex = 0;
			/*if (stage.operationNode) {
				await this.#processOperationNodeArray(stage.operationNode, node);
			} else {
				throw 'Invalid stage';
			}* /
			return node;
		}*/

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #processTextureStage(stage: any, context: Context): TextureStage | null {
		let node = null;

		let texture;
		if (context.team == 0) {
			texture = (stage.textureRed ?? stage.texture_red) || stage.texture;
		} else {
			texture = (stage.textureBlue ?? stage.texture_blue) || stage.texture;
		}

		let texturePath = this.#getVarField(texture) ?? '';
		texturePath = texturePath.replace(/\.tga$/, '');
		if (texturePath) {
			//texturePathPrefixRemoveMe + texturePath + this.#imageExtension;
			if (!node) {
				node = this.nodeImageEditor.addNode(TEXTURE_LOOKUP_NODE, { textureSize: context.textureSize });
				node?.setInitialParamValue(NodeParamOrigin.Code, 'path', texturePath);
			}
		}
		if (!node) {
			return null;
		}

		node.addEventListener(NodeEventType.ParamChanged, (event) => {
			void (async (): Promise<void> => {
				const detail = (event as CustomEvent<NodeParamChangedEvent>).detail;
				if (detail.paramName === 'path' && detail.origin === NodeParamOrigin.Gui) {
					const texture = await Stage.getTexture(detail.newValue as string);
					if (texture) {
						(node as TextureLookup).setInputTexture(texture);
						await node.revalidate({ updatePreview: true });
					}
				}
			})()
		});

		const textureStage = new TextureStage(node);
		textureStage.texturePath = texturePath;

		if (stage.adjustBlack ?? stage.adjust_black) {
			ParseRangeThenDivideBy(textureStage.parameters.adjustBlack, this.#getVarField(stage.adjustBlack ?? stage.adjust_black));
		}
		if (stage.adjustOffset ?? stage.adjust_offset) {
			ParseRangeThenDivideBy(textureStage.parameters.adjustOffset, this.#getVarField(stage.adjustOffset ?? stage.adjust_offset));
		}
		if (stage.adjustGamma ?? stage.adjust_gamma) {
			ParseInverseRange(textureStage.parameters.adjustGamma, this.#getVarField(stage.adjustGamma ?? stage.adjust_gamma));
		}
		if (stage.scaleUv ?? stage.scale_uv) {
			ParseRange(textureStage.parameters.scaleUV, this.#getVarField(stage.scaleUv ?? stage.scale_uv));
		}
		if (stage.rotation) {
			ParseRange(textureStage.parameters.rotation, this.#getVarField(stage.rotation));
		}
		if (stage.translateU ?? stage.translate_u) {
			ParseRange(textureStage.parameters.translateU, this.#getVarField(stage.translateU ?? stage.translate_u));
		}
		if (stage.translateV ?? stage.translate_v) {
			ParseRange(textureStage.parameters.translateV, this.#getVarField(stage.translateV ?? stage.translate_v));
		}
		if (stage.flipU ?? stage.flip_u) {
			textureStage.parameters.allowFlipU = Number(this.#getVarField(stage.flipU ?? stage.flip_u) ?? 0) != 0;
		}
		if (stage.flipV ?? stage.flip_v) {
			textureStage.parameters.allowFlipV = Number(this.#getVarField(stage.flipV ?? stage.flip_v) ?? 0) != 0;
		}

		return textureStage;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #processSelectStage(stage: any, context: Context): SelectStage | null {
		const selectParametersNode = this.nodeImageEditor.addNode('int array', { length: 16, textureSize: context.textureSize });
		if (!selectParametersNode) {
			return null;
		}

		const selectNode = this.nodeImageEditor.addNode('select', { textureSize: context.textureSize });
		if (!selectNode) {
			return null;
		}
		const selectStage = new SelectStage(selectNode, this.nodeImageEditor, context.textureSize);

		selectNode.setPredecessor('selectvalues', selectParametersNode, 'output');

		if (stage.groups) {
			selectStage.texturePath = this.#getVarField(stage.groups) ?? '';
		}

		if (stage.select) {
			//selectNode.params.threshold = [];
			const arr = stage.select;
			for (let i = 0; i < arr.length; i++) {
				const varField = arr[i];
				const level = this.#getVarField(varField) ?? '0';
				(selectParametersNode as IntArrayNode).setValue(i, parseInt(level));
			}
		}

		selectNode.invalidate();
		return selectStage;
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static #processApplyStickerStage(stage: any, context: Context): ApplyStickerStage | null {
		const applyStickerNode = this.nodeImageEditor.addNode(this.#textureApplyStickerNode, { textureSize: context.textureSize });
		if (!applyStickerNode) {
			return null;
		}

		applyStickerNode.addEventListener(NodeEventType.ParamChanged, (event) => {
			void (async (): Promise<void> => {
				const detail = (event as CustomEvent<NodeParamChangedEvent>).detail;
				if (detail.paramName === 'path' && detail.origin === NodeParamOrigin.Gui) {

					const texture = await Stage.getTexture(detail.newValue as string);
					if (texture) {
						(applyStickerNode as TextureLookup).setInputTexture(texture);
						void applyStickerNode.revalidate({ updatePreview: true });
					}
				}
			})()
		});

		const applyStickerStage = new ApplyStickerStage(applyStickerNode);

		if (stage.adjustBlack ?? stage.adjust_black) {
			ParseRangeThenDivideBy(applyStickerStage.parameters.adjustBlack, this.#getVarField(stage.adjustBlack ?? stage.adjust_black));
		}
		if (stage.adjustOffset ?? stage.adjust_offset) {
			ParseRangeThenDivideBy(applyStickerStage.parameters.adjustOffset, this.#getVarField(stage.adjustOffset ?? stage.adjust_offset));
		}
		if (stage.adjustGamma ?? stage.adjust_gamma) {
			ParseInverseRange(applyStickerStage.parameters.adjustGamma, this.#getVarField(stage.adjustGamma ?? stage.adjust_gamma));
		}

		if (stage.destBl ?? stage.dest_bl) {
			ParseVec2(applyStickerStage.parameters.bl, this.#getVarField(stage.destBl ?? stage.dest_bl));
		}
		if (stage.destTl ?? stage.dest_tl) {
			ParseVec2(applyStickerStage.parameters.tl, this.#getVarField(stage.destTl ?? stage.dest_tl));
		}
		if (stage.destTr ?? stage.dest_tr) {
			ParseVec2(applyStickerStage.parameters.tr, this.#getVarField(stage.destTr ?? stage.dest_tr));
		}

		if (stage.sticker) {
			const arr = stage.sticker;
			for (const operationSticker of arr) {
				//const operationSticker = arr[i];
				const sticker = new Sticker();
				sticker.fileName = this.#getVarField(operationSticker.base) ?? '';
				if (operationSticker.weight) {
					sticker.weight = Number(this.#getVarField(operationSticker.weight) ?? 1);
				}
				applyStickerStage.parameters.possibleStickers.push(sticker);
			}
		} else {
			throw new Error('No sticker defined');
		}
		applyStickerNode.invalidate();
		return applyStickerStage;
	}

	static #getVarField(field: StageField): string | null {
		if (!field) { return null; }
		if (field.variable) {
			const v = this.variables[field.variable];
			if (v) {
				return v;
			}
		}
		return field.string;
	}
}

function ParseRange(output: Range, input: string | null): void {
	if (!input) {
		output.low = 0;
		output.high = 0;
		return;
	}
	input = input.trim();
	const range = input.split(/\s+/);

	switch (range.length) {
		case 1:
			output.low = Number(range[0]);
			output.high = output.low;
			break;
		case 2:
			output.low = Number(range[0]);
			output.high = Number(range[1]);
			break;
		default:
			console.error('Wrong range expression : ', input);
			break;
	}
}

function ParseVec2(output: vec2, input: string | null): void {
	if (!input) {
		output[0] = 0;
		output[1] = 0;
		return;
	}
	input = input.trim();
	const range = input.split(' ');

	if (range.length == 2) {
		output[0] = Number(range[0]);
		output[1] = Number(range[1]);
	}
}

function ParseInverseRange(output: Range, input: string | null): void {
	ParseRange(output, input);
	if (output.low) {
		output.low = 1.0 / output.low;
	}
	if (output.high) {
		output.high = 1.0 / output.high;
	}
}

function ParseRangeThenDivideBy(output: Range, input: string | null, div = 255): void {
	ParseRange(output, input);
	output.low /= div;
	output.high /= div;

}
