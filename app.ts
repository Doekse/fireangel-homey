import FireAngelApp from './lib/FireAngelApp';

/**
 * Homey app entry point. Delegates to {@link FireAngelApp} so shared logic stays under `lib/`.
 */
module.exports = class App extends FireAngelApp {};
