/**
 * Rubi 的毛色方案。
 *
 * 想改成你家兔兔的颜色？只需要改这里（或在桌宠「设置」里切换）。
 * 每个字段的含义：
 *   fur       身体主色          furLight  肚皮 / 口鼻 / 爪子等浅色
 *   ear       耳朵外侧颜色      earInner  耳朵内侧颜色
 *   nose      鼻子颜色          blush     腮红颜色
 *   eye       眼睛颜色
 */
export const PALETTES = {
  milktea: {
    label: '奶茶重点',
    hint: '奶油色身体 + 奶茶色垂耳',
    fur: '#ecd9bd',
    furLight: '#fbf2e4',
    ear: '#b58a68',
    earInner: '#e8b9a9',
    nose: '#b2786e',
    blush: '#f0a292',
    eye: '#2b1f1a',
  },
  cream: {
    label: '奶白',
    hint: '像个刚出炉的糯米团子',
    fur: '#f5eee3',
    furLight: '#fffaf3',
    ear: '#eadbc8',
    earInner: '#f0c4b4',
    nose: '#c98f8a',
    blush: '#f5b3a6',
    eye: '#33241d',
  },
  oat: {
    label: '燕麦',
    hint: '暖洋洋的燕麦棕',
    fur: '#d9bf9c',
    furLight: '#f0e3cf',
    ear: '#b98f68',
    earInner: '#e0b3a3',
    nose: '#9d6d62',
    blush: '#eda696',
    eye: '#2b1f1a',
  },
  smoke: {
    label: '烟灰',
    hint: '软乎乎的蓝灰色',
    fur: '#bcb6b0',
    furLight: '#e9e4de',
    ear: '#8a827c',
    earInner: '#d8b5ad',
    nose: '#8a6f6d',
    blush: '#e8a9a2',
    eye: '#241f1c',
  },
};

export const DEFAULT_PALETTE = 'milktea';
