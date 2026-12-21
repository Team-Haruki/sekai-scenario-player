import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { assetHandler } from '../server/asset-tree';

test('back-view costumes use the back library of their character', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'story-manifest-'));
  const live2d = path.join(root, 'startapp/live2d');
  const model = rel => {
    const dir = path.join(live2d, 'model', rel);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${path.basename(rel)}.model3`), '{}');
  };
  for (const rel of ['v2/main/20_mizuki/v2_20mizuki', 'v2/sub/v2_20mizuki_back', 'v2/main/19_ena/v2_19ena'])
    fs.mkdirSync(path.join(live2d, 'motion', `${rel}_motion_base/motion`), { recursive: true });
  model('v2/main/20_mizuki/v2_20mizuki_culture');
  model('v2/sub/v2_20mizuki_culture_back');
  model('v2/sub/v2_20mizuki_culture_back02');
  model('v2/main/19_ena/v2_19ena_culture_back');

  const handler = assetHandler({ root });
  const server = createServer((req, res) => handler(req, res, () => { res.statusCode = 404; res.end(); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  try {
    const manifest = await (await fetch(`http://127.0.0.1:${server.address().port}/model_manifest.json`)).json();
    const library = costume => `${manifest[costume].motionDir}/${manifest[costume].motionBase}`;
    assert.equal(library('v2_20mizuki_culture_back'), 'v2/sub/v2_20mizuki_back_motion_base');
    assert.equal(library('v2_20mizuki_culture_back02'), 'v2/sub/v2_20mizuki_back_motion_base');
    // Front-view costumes, and characters without a back library, keep the ordinary one.
    assert.equal(library('v2_20mizuki_culture'), 'v2/main/20_mizuki/v2_20mizuki_motion_base');
    assert.equal(library('v2_19ena_culture_back'), 'v2/main/19_ena/v2_19ena_motion_base');
  } finally {
    server.closeAllConnections();
    await new Promise(r => server.close(() => r()));
    fs.rmSync(root, { recursive: true });
  }
});
