import {RIGS, type Bone, type DisplayTransform, type Rig, type Vec3} from './rig-data';

export type ModelType = keyof typeof RIGS;

const ZERO: Vec3 = [0, 0, 0];
const IDENTITY: DisplayTransform = {scale: [1, 1, 1], offset: ZERO};
const BODY_TYPES: ReadonlySet<ModelType> = new Set(['horse', 'wolf', 'llama', 'happy_ghast', 'nautilus']);
const FACE_NAMES: string[] = ['north', 'east', 'south', 'west', 'up', 'down'];

// 所有骨架共用一张 16×16 的不透明色卡，每个部位占用 4×4 像素
const GUIDE_TEXTURE = {
  name: 'colors.png',
  folder: '',
  namespace: '',
  id: '0',
  source: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAVElEQVR4nGPQO1P4HxmbzLiNgj8e4UfBz31sUPBwMGB25Lb/yFhqzxwU/KxOCQW/+fARBQ8HA+p7ev8jY7EFrSj4gKU2CtZs2ImCh4MB/ykEw8AAAF+u7y9j1+PeAAAAAElFTkSuQmCC',
  uuid: 'armor3d-java-26-2-part-guides',
  particle: false,
  render_mode: 'default',
  render_sides: 'auto',
  frame_time: 1,
  frame_order_type: 'loop',
  frame_order: '',
  frame_interpolate: false,
  visible: true,
  internal: true,
  saved: false,
  uv_width: 16,
  uv_height: 16,
} as const;

interface PartMetadata {
  rest_pose: true;
  display_transform: DisplayTransform;
}

interface EquipmentMetadata {
  minecraft_version: string;
  reference_geometry: string;
  reference_cubes_exported: boolean;
  coordinate_space: string;
  groups: Record<string, PartMetadata>;
  model_types: ModelType[];
}

interface ProjectNode {
  name: string;
  uuid: string;
  origin: Vec3;
  rotation: Vec3;
  export: true;
  visibility: boolean;
}

interface ModelRoot extends ProjectNode {
  isOpen: false;
  children: Group[];
}

interface Group extends ProjectNode {
  color: number;
  locked: false;
  isOpen: false;
  equipment3d_rest_pose?: true;
  equipment3d_display_transform?: DisplayTransform;
  children: (string | Group)[];
}

type Faces = Record<string, {uv: number[]; texture: number}>;

interface Cube extends ProjectNode {
  type: 'cube';
  box_uv: false;
  from: Vec3;
  to: Vec3;
  color: number;
  locked: false;
  render_order: 'default';
  faces: Faces;
}

export function equipmentRootName(type: ModelType): string {
  return BODY_TYPES.has(type) ? `${type}_body` : type;
}

function guideFaces(index: number): Faces {
  const u: number = (index % 4) * 4;
  const v: number = Math.floor(index / 4) * 4;
  const uv: number[] = [u, v, u + 4, v + 4];
  return Object.fromEntries(FACE_NAMES.map(face => [face, {uv, texture: 0}]));
}

function buildParts(type: ModelType, visible: boolean, elements: Cube[], groups: Record<string, PartMetadata>): Group[] {
  const rig: Rig = RIGS[type];
  const transform: DisplayTransform = rig.transform ?? IDENTITY;

  return rig.bones.map((part, index) => {
    const color: number = index % 8;
    const faces: Faces = guideFaces(index);

    function emitGroup(bone: Bone, parentId: string): Group {
      const path: string = bone.sourcePath ?? bone.name;
      const uuid: string = `${parentId}-${path}`;
      const sourceName: string = path.slice(path.lastIndexOf('-') + 1);
      const children: (string | Group)[] = [];

      bone.cubes?.forEach(([from, to], cubeIndex) => {
        const cubeId: string = `${uuid}-cube-${cubeIndex}`;
        elements.push({
          name: `${part.name} ${sourceName} ${cubeIndex + 1}`,
          type: 'cube',
          box_uv: false,
          uuid: cubeId,
          from,
          to,
          origin: bone.cubeOrigin ?? bone.origin,
          rotation: ZERO,
          color,
          locked: false,
          visibility: visible,
          render_order: 'default',
          export: true,
          faces,
        });
        children.push(cubeId);
      });
      for (const child of bone.children ?? []) {
        children.push(emitGroup(child, uuid));
      }

      // 只给部位根骨骼标记初始姿势和显示变换，子骨骼继承父级变换
      return {
        name: bone.name,
        uuid,
        origin: bone.origin,
        rotation: bone.rotation ?? ZERO,
        color,
        export: true,
        locked: false,
        visibility: visible,
        isOpen: false,
        equipment3d_rest_pose: bone === part ? true : undefined,
        equipment3d_display_transform: bone === part ? transform : undefined,
        children,
      };
    }

    const group: Group = emitGroup(part, `armor3d-${type}-${part.name}`);
    groups[group.uuid] = {rest_pose: true, display_transform: transform};
    return group;
  });
}

export function buildEquipmentTemplate(modelTypes: readonly ModelType[]): string {
  const types: ModelType[] = [...new Set(modelTypes)];
  if (types.length === 0) {
    throw new Error('Select at least one equipment template.');
  }

  const elements: Cube[] = [];
  const groups: Record<string, PartMetadata> = {};
  const outliner: ModelRoot[] = types.map((type, index) => ({
    name: equipmentRootName(type),
    uuid: `armor3d-equipment-root-${type}`,
    origin: ZERO,
    rotation: ZERO,
    export: true,
    visibility: index === 0,
    isOpen: false,
    children: buildParts(type, index === 0, elements, groups),
  }));
  const equipment3d: EquipmentMetadata = {
    minecraft_version: '26.2',
    reference_geometry: 'vanilla_equipment_layer',
    reference_cubes_exported: true,
    coordinate_space: 'game_display_with_inverse_root_transform',
    groups,
    model_types: types,
  };

  return JSON.stringify({
    meta: {format_version: '5.0', model_format: 'free', box_uv: false},
    name: `${types.map(equipmentRootName).join('_')}_template`,
    model_identifier: '',
    visible_box: [1, 1, 0],
    variable_placeholders: '',
    variable_placeholder_buttons: [],
    timeline_setups: [],
    // Blockbench 保存时可能重建骨骼对象，保留一份按 UUID 关联的元数据
    unhandled_root_fields: {equipment3d},
    resolution: {width: 16, height: 16},
    elements,
    outliner,
    textures: [GUIDE_TEXTURE],
    equipment3d,
  }, null, 2);
}
