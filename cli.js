import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { inspectNavigation, navigationSelector } from './inspect-navigation.js';

const usage = `Usage: node cli.js <url> [url ...] [options]

  --widths <list>      Comma-separated widths in pixels (default: 390,768,1440)
  --selector <css>     CSS selector for links and buttons to check
  --json               Print results as JSON
  --help               Show this help`;

function readOptions() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      widths: { type: 'string', default: '390,768,1440' },
      selector: { type: 'string', default: navigationSelector },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help) return null;
  if (positionals.length === 0) throw new Error('Supply at least one HTTP or HTTPS URL.');

  const urls = positionals.map(value => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');
    }
    return url.href;
  });
  const widths = [...new Set(values.widths.split(',').map(width => Number(width.trim())))];
  if (widths.some(width => !Number.isInteger(width) || width < 1 || width > 10000)) {
    throw new Error('Widths must be whole numbers between 1 and 10000.');
  }
  return { urls, widths, selector: values.selector, json: values.json };
}

async function checkPage(browser, url, width, selector) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    if (response && !response.ok()) throw new Error(`HTTP ${response.status()}`);

    await page.locator(selector).first().waitFor({ state: 'attached', timeout: 5000 }).catch(error => {
      if (error.name !== 'TimeoutError') throw error;
    });
    await page.evaluate(() => new Promise(resolve => {
      const timer = setTimeout(resolve, 3000);
      document.fonts.ready.then(() => {
        clearTimeout(timer);
        resolve();
      });
    }));

    const result = await page.evaluate(inspectNavigation, selector);
    if (result.checked === 0) {
      return { url, width, ...result, error: 'No visible controls matched. Check the navigation selector.' };
    }
    return { url, width, ...result };
  } catch (error) {
    return { url, width, error: error.message };
  } finally {
    await page.close();
  }
}

function printResults(results) {
  for (const { url, width, error, findings, checked } of results) {
    if (error) {
      console.log(`${width}px ${url} — ${error}`);
      continue;
    }
    console.log(`${width}px ${url} — ${findings.length} clipped of ${checked} checked`);
    for (const { label, target, clippedPixels, elementPixels, clippedBy } of findings) {
      const control = target ? `${label} (${target})` : label;
      console.log(`  ${control}: ${clippedPixels} of ${elementPixels}px clipped by ${clippedBy}`);
    }
  }
}

async function main() {
  const options = readOptions();
  if (!options) {
    console.log(usage);
    return;
  }

  const browser = await chromium.launch({ channel: process.env.NAV_CLIP_BROWSER_CHANNEL });
  const results = [];
  try {
    for (const url of options.urls) {
      for (const width of options.widths) {
        results.push(await checkPage(browser, url, width, options.selector));
      }
    }
  } finally {
    await browser.close();
  }

  if (options.json) console.log(JSON.stringify(results, null, 2));
  else printResults(results);

  if (results.some(result => result.error)) process.exitCode = 2;
  else if (results.some(result => result.findings.length)) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 2;
});
