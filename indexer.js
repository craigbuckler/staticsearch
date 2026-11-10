import pkg from './package.json' with { type: 'json' };
import process from 'node:process';
import { readdir, readFile, cp } from 'node:fs/promises';
import { join, resolve, dirname, extname, sep } from 'node:path';
import crypto from 'node:crypto';

import { PerfPro } from 'perfpro';
import { ConCol } from 'concol';

import { env } from './lib/util.js';
import { parseRobotsTxt, parseHTML } from './lib/parser.js';
import { findReadableDir, writePath, deletePath } from './lib/file.js';
import { stemFilename, stemFunction, stopWords } from './lib/lang.js';

// performance handler
const perf = new PerfPro('StaticSearch');

// console logger
export let concol = new ConCol('StaticSearch', 'magentaBright');


// search indexer
class StaticSearch {

  // configuration defaults
  #agent = 'staticsearch';
  #clientJS = ['staticsearch.js', 'staticsearch-bind.js', 'staticsearch-component.js', 'staticsearch-here.js'];
  #wordIndexChars = 2;
  #JSONspacing = '';

  buildDir = env('BUILD_DIR');
  searchDir = env('SEARCH_DIR');
  buildRoot = env('BUILD_ROOT', '/');
  siteDomain = env('SITE_DOMAIN', 'http://localhost');
  siteIndexExt = env('SITE_INDEXEXT', '.htm');
  siteIndexFile = env('SITE_INDEXFILE', 'index.html');

  siteParseRobotsFile = (env('SITE_PARSEROBOTSFILE', 'true').toLowerCase() !== 'false');
  siteParseRobotsMeta = (env('SITE_PARSEROBOTSMETA', 'true').toLowerCase() !== 'false');

  pageDOMSelectors = env('PAGE_DOMSELECTORS', '');
  pageDOMExclude = env('PAGE_DOMEXCLUDE', '');

  language = env('LANGUAGE');
  wordCrop = env('WORDCROP');
  stopWords = env('STOPWORDS');
  stopWordsDefault = (env('STOPWORDS_DEFAULT', 'true').toLowerCase() !== 'false');

  wordWeight = {
    title:        env('WEIGHT_TITLE', 10),
    description:  env('WEIGHT_DESCRIPTION', 8),
    keywords:     env('WEIGHT_KEYWORDS', 1),
    h2:           env('WEIGHT_H2', 6),
    h3:           env('WEIGHT_H3', 5),
    h4:           env('WEIGHT_H4', 4),
    h5:           env('WEIGHT_H5', 3),
    h6:           env('WEIGHT_H6', 2),
    content:      env('WEIGHT_CONTENT', 1),
    emphasis:     env('WEIGHT_EMPHASIS', 2),
    alt:          env('WEIGHT_ALT', 1),
    link:         env('WEIGHT_LINK', 5)
  };

  logLevel = env('LOGLEVEL', 2);

  // start indexing
  async index() {

    // concol defaults
    concol = new ConCol('StaticSearch', 'magentaBright', parseFloat(this.logLevel) || 0);

    // find readable build directory
    const workingBuildDir = await findReadableDir(process.cwd(), this.buildDir || './build,./dist,./dest,./out,./target,./');

    if (!workingBuildDir) {
      concol.error('no static site build directory found');
      return;
    }

    // set working directories
    const
      workingSearchDir = this.searchDir ? resolve(process.cwd(), this.searchDir) : resolve(workingBuildDir, './search'),
      workingStaticSite = resolve( '/', dirname( import.meta.url.replace(/^[^/]*\/+/, '') ) );

    // file extension match
    const
      extMatch = (this.siteIndexExt || '.htm').trim().toLowerCase(),
      logLine = '─'.repeat(53);

    concol.log([
      logLine,
      '   ___ _        _   _    ___                  _    ',
      '  / __| |_ __ _| |_(_)__/ __| ___ __ _ _ _ __| |_  ',
      '  \\__ \\  _/ _` |  _| / _\\__ \\/ -_) _` | \'_/ _| \' \\ ',
      '  |___/\\__\\__,_|\\__|_\\__|___/\\___\\__,_|_| \\__|_||_|',
      '',
      (`version ${ pkg.version } `).padStart(34, ' '),
      '              https://staticsearch.com/',
      '',
    ], 2);

    concol.log(['StaticSearch indexing started', '', [`processing ${ extMatch } files in`, workingBuildDir], ['writing index data to', workingSearchDir], '' ], 1);

    // set language, stem and stopword
    this.language = (this.language || 'en').trim().toLowerCase();
    this.wordCrop = Math.max(3, parseFloat(this.wordCrop) || 7);

    const
      stem = await stemFunction(this.language),
      stopword = await stopWords(this.language, this.stopWordsDefault, this.stopWords, this.wordCrop);

    // parse robots.txt and get path checking function
    const robotsAllows = await parseRobotsTxt(
      join(workingBuildDir, 'robots.txt'),
      this.#agent,
      this.siteParseRobotsFile
    );

    // parse DOM selectors array/string
    if (!Array.isArray(this.pageDOMSelectors)) this.pageDOMSelectors = this.pageDOMSelectors.split(',');
    this.pageDOMSelectors = this.pageDOMSelectors.map(v => v.trim()).filter(v => v).join(',');

    // parse DOM exclusions array/string
    if (!Array.isArray(this.pageDOMExclude)) this.pageDOMExclude = this.pageDOMExclude.split(',');
    this.pageDOMExclude = this.pageDOMExclude.map(v => v.trim()).filter(v => v).join(',');

    // find all HTML files
    let buildFile = (await readdir(workingBuildDir, { recursive: true }))
      .filter(f => extname(f).toLowerCase().includes( extMatch ));

    // record total number of HTML files
    const totalHTMLfiles = buildFile.length;

    buildFile = buildFile
      .map(file => {

        // determine full filename and slug
        let slug = join( this.buildRoot, file );
        file = join(workingBuildDir, file);

        if (slug.endsWith( this.siteIndexFile )) {
          slug = dirname(slug);
          if (!slug.endsWith(sep)) slug += sep;
        }
        slug = slug.replaceAll(sep, '/');

        return { file, slug };

      })
      .filter(f => robotsAllows(f.slug)); // remove slugs blocked by robots.txt

    // read and parse HTML files
    perf.mark('HTML parsing');
    const
      // extract HTML <head>
      headRe = /<head.+<\/head>/s,
      // remove <!-- comments -->
      commentRe = /<!--.*?-->/gs,
      // permit indexing when <meta name="staticsearch" content="index">
      robotSSIdx = new RegExp(`<meta[^>]*name=[^>]*${ this.#agent }[^>]*[^no]index`, 's'),
      // do not permit indexing when <meta name="robots|staticsearch" content="noindex">
      robotNoIdx = new RegExp(`<meta[^>]*name=[^>]*(robots|${ this.#agent })[^>]*noindex`, 's');

    (await Promise.allSettled(
      buildFile.map(f => readFile( f.file, { encoding: 'utf8' } ) )
    )).forEach((f, idx) => {

      // if parsing <meta name="robots">, extract HTML <head> and remove comments
      const htmlHead = this.siteParseRobotsMeta &&
        (headRe.exec(f.value || '')?.[0] || '').replaceAll(commentRe, '').trim().toLowerCase();

      if ( f.value && ( !htmlHead || robotSSIdx.test(htmlHead) || !robotNoIdx.test(htmlHead) ) ) {

        const html = parseHTML(
          f.value,                // HTML string
          this.pageDOMSelectors,  // DOM selectors
          this.pageDOMExclude,    // DOM exclusions
          this.siteDomain,        // domain
          buildFile[idx].slug,    // slug
          this.siteIndexFile,     // index filename
          stem,                   // stem function
          stopword,               // stopword list
          this.wordCrop           // max word letters
        );

        if (html) {
          buildFile[idx].html = html;
        }
        else {
          concol.warn(`Unable to parse HTML in ${ buildFile[idx].file }`, 2);
        }

      }

    });

    // remove blocked/invalid files
    buildFile = buildFile.filter(f => f.html);

    if (!buildFile.length) {
      concol.warn(`no files available for indexing at ${ workingBuildDir }`, 2);
      return;
    }

    // sort by slug
    buildFile.sort((a, b) => a.slug > b.slug ? 1 : -1);

    perf.mark('HTML parsing');
    perf.mark('word score calculations');

    const
      pageMap = new Map( buildFile.map((p, i) => [p.slug, i]) ),
      pageIndex = [],
      wordIndex = new Map();

    let ssPresent = 0;

    // create search word indexes
    buildFile.forEach((page, idx) => {

      // page data
      pageIndex[idx] = { u: page.slug };
      if (page.html.title) pageIndex[idx].t = page.html.title;
      if (page.html.description) pageIndex[idx].d = page.html.description;
      if (page.html.date) pageIndex[idx].p = page.html.date;
      if (page.html.wordcount) pageIndex[idx].w = page.html.wordcount;

      // title scores
      addWords( page.html.word.title, idx, this.wordWeight.title );

      // description scores
      addWords( page.html.word.description, idx, this.wordWeight.description );

      // keywords scores
      addWords( page.html.word.keywords, idx, this.wordWeight.keywords );

      // content scores
      addWords( page.html.word.content, idx, this.wordWeight.content );

      // emphasis scores
      addWords( page.html.word.emphasis, idx, this.wordWeight.emphasis - this.wordWeight.content );

      // alt scores
      addWords( page.html.word.alt, idx, this.wordWeight.alt );

      // headings
      for (let h = 2; h <= 6; h++) {
        const hN = 'h' + h;
        addWords( page.html.word[hN], idx, this.wordWeight[hN] - this.wordWeight.content );
      }

      // inbound links
      page.html.link.forEach((words, slug) => {
        if (pageMap.has(slug)) addWords(words, pageMap.get(slug), this.wordWeight.link);
      });

      // add words to wordScore
      function addWords( words, pageIndex, score ) {

        // do not index zero-weight words
        if (score <= 0) return;

        words.forEach(word => {

          if (!wordIndex.has(word)) wordIndex.set(word, new Map());
          if (!wordIndex.get(word).get(pageIndex)) wordIndex.get(word).set(pageIndex, 0);
          wordIndex.get(word).set(pageIndex, wordIndex.get(word).get(pageIndex) + score);

        });

      }

      // StaticSearch client script found in at least one page
      if (page.html.ssPresent) ssPresent += 1;

    });

    perf.mark('word score calculations');
    perf.mark('index file writing');

    // output index files
    await deletePath(workingSearchDir);

    const
      wordList = [...wordIndex.keys()].sort(),
      wordFileList = [];

    let curFile = null, wordFile = [], wordHash = '';

    while (wordList.length) {

      const nextFile = wordList.length && wordList[0].slice(0, this.#wordIndexChars);

      if (nextFile === curFile) {

        // get next item
        const w = wordList.shift();
        wordFile.push( w );

      }

      if (nextFile !== curFile || !wordList.length) {

        if (curFile && wordFile.length) {

          // output word file
          wordFileList.push(curFile);

          const wordOut = {};

          wordFile.forEach(w => {
            wordOut[w] = Object.fromEntries( wordIndex.get(w) );
          });

          const out = JSON.stringify( wordOut, null, this.#JSONspacing );
          await writePath(join(workingSearchDir, './data/', curFile + '.json'), out);
          wordHash += out;

        }

        curFile = nextFile;
        wordFile = [];

      }

    }

    // generate index version cache
    const version = crypto.createHash('sha1').update(wordHash).digest('hex');

    // page indexes
    await writePath(join(workingSearchDir, 'index.json'), JSON.stringify(
      {
        page: pageIndex,
        file: wordFileList,
        stopword: [...stopword]
      },
      null,
      this.#JSONspacing )
    );

    // copy stem files
    const wSearchDirStem = join(workingSearchDir, './stem/');
    await cp(join(workingStaticSite, './dist/stem/'), wSearchDirStem, { recursive: true, force: true } );

    // get stem file
    const stemImport = await stemFilename(wSearchDirStem, this.language);

    // copy and modify client code
    await Promise.allSettled(
      this.#clientJS.map( async jsFile => {

        const clientJS = (await readFile( join(workingStaticSite, './dist/js/', jsFile), { encoding: 'utf8' } ))
          .replaceAll('__SSDIR__/', '')
          .replaceAll('__STEMFILE__', stemImport)
          .replaceAll('__AGENT__', this.#agent)
          .replaceAll('__RELEASE__', pkg.version)
          .replaceAll('__FILENAME__', jsFile)
          .replaceAll('__VERSION__', version)
          .replaceAll('__WORDCROP__', this.wordCrop);

        await writePath(join(workingSearchDir, jsFile), clientJS);

      })
    );

    // copy CSS files
    await cp(join(workingStaticSite, './dist/css/'), join(workingSearchDir, './css/'), { recursive: true, force: true } );

    perf.mark('index file writing');

    concol.log(

      [
        'StaticSearch indexing complete\n',

        [ `${ extMatch } files found`, totalHTMLfiles ],
        [ `${ extMatch } files excluded`, totalHTMLfiles - pageIndex.length ],
        [ `${ extMatch } files indexed`, pageIndex.length ],
        [ 'unique words indexed', wordIndex.size ],
        [ 'index files created', wordFileList.length + 1 ],

        '',

        [ 'total indexing time', perf.now(), ' ms' ],
        ...perf.allDurations().map(p => [ p.name, p.duration, ' ms']),

        '',

      ],
      1

    );

    // percentage of pages with staticsearch
    const ssPercent = Math.round(ssPresent / buildFile.length * 100);

    concol.log(

      [

        `StaticSearch client-side functionality${ ssPresent ? '' : ' NOT'} found`,
        '',

        [ 'indexed pages with search', ssPresent ],
        [ 'site search availability', ssPercent, '%' ],

        (
          ssPercent > 50 ? '' :
            `
For options, see https://staticsearch.com/

Example: put this code in every page where you want a search icon:
<script type="module" src="${ workingSearchDir.replace(workingBuildDir, '') }/staticsearch-here.js"></script>
`
        ),

        logLine,

      ],
      2

    );

  }

}

export const staticsearch = new StaticSearch();
