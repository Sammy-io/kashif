const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The calculation engine and the text live outside this folder and are shared with the web app.
const core = path.resolve(__dirname, '../../packages/core');
config.watchFolders = [path.join(core, 'src')];
config.resolver.extraNodeModules = { '@kashif/core': path.join(core, 'src') };

module.exports = config;
