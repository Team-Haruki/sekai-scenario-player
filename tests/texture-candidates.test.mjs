import { afterEach, expect, test, vi } from 'vitest';
import { fetchTexture } from '../src/scenario/assets';
import { collectItems } from '../src/scenario/preload';
import { bindAssets, candidatesKey, createAssetResolver } from '../src/scenario/resolver';

vi.stubGlobal('location', { href: 'https://site.example/' });
const PNG = 'https://assets.example/live2d/a/a.2048/texture_00.png';
const COPY = 'https://assets.example/small/a.webp';
const ctx = { id: 'story', scenario: {} };

afterEach(() => vi.unstubAllGlobals());

const answer = (files) => {
  const asked = [];
  vi.stubGlobal('fetch', async (url) => {
    asked.push(String(url));
    return files[url] ? new Response(files[url]) : new Response('', { status: 404 });
  });
  return asked;
};

test('a resolver names candidates for a texture; without the hook the URL itself is loaded', () => {
  expect(bindAssets(createAssetResolver('https://assets.example/'), ctx).texture(PNG)).toEqual([PNG]);
  const r = createAssetResolver('https://assets.example/', { texture: (url) => [COPY, url] });
  expect(bindAssets(r, ctx).texture(PNG)).toEqual([COPY, PNG]);
  for (const none of [null, []])
    expect(bindAssets(createAssetResolver('https://assets.example/', { texture: () => none }), ctx).texture(PNG)).toEqual([PNG]);
  const chosen = new Map([[candidatesKey([COPY, PNG]), PNG]]);
  expect(bindAssets(r, ctx, chosen).texture(PNG)).toEqual([PNG, COPY]);
});

test('the first candidate that exists is loaded, and a missing one is not retried', async () => {
  let asked = answer({ [COPY]: 'copy', [PNG]: 'png' });
  expect(await (await fetchTexture([COPY, PNG])).text()).toBe('copy');
  expect(asked).toEqual([COPY]);
  asked = answer({ [PNG]: 'png' });
  expect(await (await fetchTexture([COPY, PNG])).text()).toBe('png');
  expect(asked).toEqual([COPY, PNG]);
  answer({});
  await expect(fetchTexture([COPY, PNG])).rejects.toThrow('404');
});

test('a preload asks for the same candidates', () => {
  vi.stubGlobal('location', { href: 'https://site.example/' });
  const assets = bindAssets(createAssetResolver('https://assets.example/', { texture: (url) => [url.replace('.png', '.webp'), url] }), ctx);
  const scenario = { AppearCharacters: [{ CostumeType: 'a', Character2dId: 1 }], FirstLayout: [], LayoutData: [], TalkData: [], Snippets: [] };
  const manifest = { a: { modelDir: 'live2d/a', modelFile: 'a.model3.json', motionDir: 'a', motionBase: 'a' } };
  const model = collectItems({ scenario, manifest, assets }).find((i) => i.urls[0].endsWith('model3.json'));
  const named = model.names({ FileReferences: { Textures: ['a.2048/texture_00.png'] } }, model.urls[0]);
  expect(named).toEqual([{ urls: [PNG.replace('.png', '.webp'), PNG], list: true }]);
});
