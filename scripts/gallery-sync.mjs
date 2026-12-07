import { loadConfig, syncManifest } from './oss-gallery.mjs';

const { client, baseUrl, prefix } = loadConfig();
await syncManifest(client, baseUrl, prefix);
