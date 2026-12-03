// @ts-check
/**
 * The single entry point for Handlebars rendering. Foundry 14 exposes it only
 * as foundry.applications.handlebars.renderTemplate (no global fallback).
 * @param {string} path @param {object} [data]
 * @returns {Promise<string>}
 */
export const renderModuleTemplate = (path, data = {}) =>
  foundry.applications.handlebars.renderTemplate(path, data);
