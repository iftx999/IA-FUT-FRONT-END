import { siglaSugerida } from './seletor-time';

describe('seletor de time', () => {
  it('sugere sigla de três letras sem acento', () => {
    expect(siglaSugerida('Ypiranga-RS')).toBe('YPI');
    expect(siglaSugerida('Ária')).toBe('ARI');
    expect(siglaSugerida('Água Santa')).toBe('AGU');
  });
});
