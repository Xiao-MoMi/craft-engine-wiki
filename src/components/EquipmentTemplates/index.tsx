import React, {useState} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {FiDownload} from 'react-icons/fi';
import PluginFileTree from '@site/src/components/PluginFileTree';
import {buildEquipmentTemplate, equipmentRootName, type ModelType} from './rig-template';
import styles from './styles.module.css';

interface TemplateGroup {
  title: [string, string];
  options: [ModelType, string, string][];
}

const groups: TemplateGroup[] = [
  {
    title: ['Armor and wings', '盔甲与翅膀'],
    options: [
      ['humanoid', 'Humanoid', '人形盔甲'],
      ['humanoid_baby', 'Baby humanoid', '幼年人形盔甲'],
      ['wings', 'Elytra', '鞘翅'],
    ],
  },
  {
    title: ['Mob equipment', '生物装备'],
    options: [
      ['wolf', 'Wolf armor', '狼铠'],
      ['horse', 'Horse armor', '马铠'],
      ['llama', 'Llama decor', '羊驼装饰'],
      ['happy_ghast', 'Happy ghast harness', '快乐恶魂挽具'],
      ['nautilus', 'Nautilus armor', '鹦鹉螺盔甲'],
    ],
  },
  {
    title: ['Saddles', '鞍具'],
    options: [
      ['pig_saddle', 'Pig', '猪'],
      ['strider_saddle', 'Strider', '炽足兽'],
      ['camel_saddle', 'Camel', '骆驼'],
      ['camel_husk_saddle', 'Camel husk', '尸壳骆驼'],
      ['horse_saddle', 'Horse', '马'],
      ['donkey_saddle', 'Donkey', '驴'],
      ['mule_saddle', 'Mule', '骡'],
      ['skeleton_horse_saddle', 'Skeleton horse', '骷髅马'],
      ['zombie_horse_saddle', 'Zombie horse', '僵尸马'],
      ['nautilus_saddle', 'Nautilus', '鹦鹉螺'],
    ],
  },
];

const types: ModelType[] = groups.flatMap(group => group.options.map(([type]) => type));

function downloadTemplate(selection: ModelType[], filename: string): void {
  const file: Blob = new Blob([buildEquipmentTemplate(selection)], {type: 'application/json;charset=utf-8'});
  const link: HTMLAnchorElement = document.createElement('a');
  const url: string = URL.createObjectURL(file);
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function EquipmentTemplates(): React.JSX.Element {
  const zh: boolean = useDocusaurusContext().i18n.currentLocale === 'zh-Hans';
  const [selection, setSelection] = useState<ModelType[]>(['humanoid']);
  const count: number = selection.length;
  const name: string = count === 1 ? equipmentRootName(selection[0]) : 'equipment';
  const filename: string = `${name}_template.bbmodel`;

  function toggle(type: ModelType, checked: boolean): void {
    setSelection(current => checked ? [...current, type] : current.filter(value => value !== type));
  }

  return (
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        <strong aria-live="polite">{zh ? `已选 ${count} 项` : `${count} selected`}</strong>
        <button type="button" disabled={count === types.length} onClick={() => setSelection(types)}>
          {zh ? '全选' : 'Select all'}
        </button>
        <button type="button" disabled={!count} onClick={() => setSelection([])}>
          {zh ? '清空' : 'Clear'}
        </button>
      </div>
      {groups.map(({title, options}) => (
        <fieldset key={title[0]} className={styles.group}>
          <legend>{title[zh ? 1 : 0]}</legend>
          <div className={styles.grid}>
            {options.map(([type, english, chinese]) => (
              <label key={type} title={equipmentRootName(type)}>
                <input
                  type="checkbox"
                  value={type}
                  checked={selection.includes(type)}
                  onChange={event => toggle(type, event.target.checked)}
                />
                {zh ? chinese : english}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className={styles.footer}>
        <span aria-live="polite">
          {count ? filename : (zh ? '请至少选择一项' : 'Select at least one template')}
        </span>
        <button type="button" disabled={!count} onClick={() => downloadTemplate(selection, filename)}>
          <FiDownload aria-hidden="true" />
          {zh ? '下载骨架模板' : 'Download template'}
        </button>
      </div>
    </div>
  );
}

export function RubyTextureTree(): React.JSX.Element {
  return (
    <div className={styles.examplePack}>
      <PluginFileTree
        title="resourcepack/assets/demo"
        initialTreeData={[{
          id: 'textures', name: 'textures', isOpen: true,
          children: [{
            id: 'entity', name: 'entity', isOpen: true,
            children: [{
              id: 'equipment', name: 'equipment', isOpen: true,
              children: ['humanoid', 'humanoid_leggings'].map(layer => ({
                id: layer, name: layer, isOpen: true,
                children: [{id: `${layer}/ruby.png`, name: 'ruby.png'}],
              })),
            }],
          }],
        }]}
      />
    </div>
  );
}

const exampleModels: string[] = ['steampunk_armor.bbmodel', 'steampunk_wings.bbmodel'];

export function ExampleModels(): React.JSX.Element {
  const base: string = useBaseUrl('/file/equipment/');
  return (
    <div className={styles.examplePack}>
      <div className={styles.examples}>
        {exampleModels.map(filename => (
          <a key={filename} href={base + filename} download={filename}>
            <FiDownload aria-hidden="true" />
            {filename}
          </a>
        ))}
      </div>
      <PluginFileTree
        title="plugins/CraftEngine"
        initialTreeData={[{
          id: 'resources', name: 'resources', isOpen: true,
          children: [{
            id: 'demo', name: 'demo', isOpen: true,
            children: [
              {
                id: 'blueprint', name: 'blueprint', isOpen: true,
                children: exampleModels.map(name => ({id: name, name})),
              },
              {
                id: 'configuration', name: 'configuration', isOpen: true,
                children: [{id: 'steampunk.yml', name: 'steampunk.yml'}],
              },
            ],
          }],
        }]}
      />
    </div>
  );
}
