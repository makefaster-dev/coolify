#!/usr/bin/env node
/**
 * Precompress the built static assets so nginx can serve them with
 * `gzip_static on;` instead of spending CPU compressing (or, before this,
 * not compressing at all) on every request.
 *
 * Writes a `.gz` sibling next to every compressible file in public/build.
 * Uses only node's built-in zlib, so it adds no build dependencies.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

const gzipAsync = promisify(gzip);

const COMPRESSIBLE = new Set(['.css', '.js', '.mjs', '.svg', '.json', '.txt', '.html', '.xml', '.map']);
const MIN_SIZE_BYTES = 1024;

const buildDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'build');

async function* walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            yield* walk(full);
        } else {
            yield full;
        }
    }
}

let compressed = 0;
let skipped = 0;

for await (const file of walk(buildDir)) {
    const ext = path.extname(file);
    if (!COMPRESSIBLE.has(ext)) {
        continue;
    }
    const source = await fs.readFile(file);
    if (source.length < MIN_SIZE_BYTES) {
        skipped++;
        continue;
    }
    const gzipped = await gzipAsync(source, { level: constants.Z_BEST_COMPRESSION });
    if (gzipped.length >= source.length) {
        skipped++;
        continue;
    }
    await fs.writeFile(`${file}.gz`, gzipped);
    compressed++;
}

console.log(`precompress-assets: wrote ${compressed} .gz files (${skipped} skipped)`);
