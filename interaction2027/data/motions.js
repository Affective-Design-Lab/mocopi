// 動格コード（論文「「動格」の表現方法の基礎検討」の表による）。コードが変わったら、このファイルの MOTIONS だけを直す。
window.DOKAKU = {
  SAT: [
    { key: 'S', name: '移動の速さ', codes: ['L2', 'L1', 'S0', 'H1', 'H2'], words: ['遅い', 'やや遅い', '中間', 'やや速い', '速い'] },
    { key: 'A', name: '動きの大きさ', codes: ['C2', 'C1', 'A0', 'E1', 'E2'], words: ['小さい', 'やや小さい', '中間', 'やや大きい', '大きい'] },
    { key: 'T', name: '姿勢の傾き', codes: ['B2', 'B1', 'T0', 'F1', 'F2'], words: ['後傾', 'やや後傾', '中間', 'やや前傾', '前傾'] },
  ],
  IMP: [
    { name: '感情の明暗', minus: '暗', plus: '明', minusWord: '暗い', plusWord: '明るい' },
    { name: '動きの緩急', minus: '緩', plus: '急', minusWord: '緩やか', plusWord: '急' },
    { name: '安定感', minus: '揺', plus: '定', minusWord: '揺れる', plusWord: '安定' },
  ],
  MOTIONS: [
    { id: 'M01', sat: 'H1-E1-F2', imp: '暗○○' },
    { id: 'M02', sat: 'L2-C1-B2', imp: '暗緩揺' },
    { id: 'M03', sat: 'H1-E1-T0', imp: '明○○' },
    { id: 'M04', sat: 'L1-A0-B1', imp: '○緩○' },
    { id: 'M05', sat: 'H2-E2-B2', imp: '明急定' },
    { id: 'M06', sat: 'S0-A0-F1', imp: '○緩揺' },
    { id: 'M07', sat: 'L2-C2-B2', imp: '○緩揺' },
    { id: 'M08', sat: 'L2-C2-B1', imp: '暗緩揺' },
    { id: 'M09', sat: 'H2-E2-F2', imp: '明○定' },
    { id: 'M10', sat: 'L1-C1-F1', imp: '暗緩揺' },
    { id: 'M11', sat: 'S0-C2-T0', imp: '暗緩揺' },
  ],
};
