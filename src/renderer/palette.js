/**
 * Rubi 的毛色方案。
 *
 * 想改成你家兔兔的颜色？只需要改这里（或在桌宠「设置」里切换）。
 * 每个字段的含义：
 *   fur       主色 / 白毛         furLight  口鼻 / 爪子 / 胸毛等浅色
 *   ear       耳朵外侧颜色        earInner  耳朵内侧颜色
 *   nose      鼻子颜色            blush     腮红颜色
 *   eye       眼睛颜色
 *
 * 可选字段（目前只有「橘白 · 我家兔兔」用到）：
 *   patch     花纹的橘色
 *   pattern   'ginger' → 打开 rabbit.js 里的顶点着色花纹（白鼻梁 + 橘眼罩 + 橘鞍背…）
 */
export const PALETTES = {
  // —— 按 reference/ 里 6 张本尊照片提炼的「我家兔兔」皮肤（v0.2 起的默认）——
  ginger: {
    label: '橘白 · 我家兔兔',
    hint: '白鼻梁 + 橘色眼罩 + 橘色垂耳 + 白胸毛',
    fur: '#f6eee2', // 白毛（身体 / 鼻梁 / 围兜 / 白袜子）
    furLight: '#fffaf2',
    ear: '#b27c57', // 奶茶橘色的垂耳
    earInner: '#e7b9a8',
    nose: '#d59a97', // 浅粉鼻头
    blush: '#f1a79a',
    eye: '#1f1815',
    patch: '#c17b4b', // 本尊的橘棕色花纹
    pattern: 'ginger',
  },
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
