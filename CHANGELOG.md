# Changelog

## [0.9.2 - 2026-11-10](#092---2026-11-10)

* improved parsing of robots.txt (follows [Google specification](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec))
* improved parsing of robots and staticsearch `<meta>` tags
* module updates


## [0.9.1 - 2026-08-19](#091---2026-08-19)

* shorter `fetch` timeout handler
* minor bug fixes
* module updates
* updated README.md


## [0.9.0 - 2026-07-27](#090---2026-07-27)

* new `--indexext` option sets full or partial extension name of indexed HTML files
* parses `<meta name="keywords" content="...">` tags
* zero-weight words are not indexed
* converts compound words with hyphens, underscores, or apostrophes to a single word: *"co-worker's"* becomes *"coworkers"* in the index


## [0.8.1 - 2026-07-13](#081---2026-07-13)

* `::part(activate)` element inherits color by default
* version shown in "powered by" footer
* set minimum Node.js engine (>= 22)
* module updates
* minor bug fixes


## [0.8.0 - 2026-06-01](#080---2026-06-01)

* add search to any page with a single `<script>` tag (`staticsearch-here.js`)
* shorter search input debounce time
* Esc closes the `<static-search>` dialog when search field is empty on Safari
* minimum font size of 16px when none is specified
* "powered by" link in `<static-search>` dialog (removable in CSS)
* improved logging with detection of client-side StaticSearch scripts


## [0.7.0 - 2026-04-14](#070---2026-04-14)

* tries to find build directory at ./build, ./dist, ./dest, ./out, ./target, then ./
* new `--ignorestopdefault` option omits default stop words for language
* `<static-search>` component is keyboard focusable
* any element with a `data-static-search="search"` attribute triggers the `<static-search>` dialog
* new partial word search and `fuzzy` configuration attribute
* result scrollbars styled to use `--staticsearch-color-fore2`
* bug fix: `search` directory added to build directory unless set
* bug fix: Windows slug path slashes now use / rather than \
* [esbuild](https://esbuild.github.io/) update
* removed some English stop words with valid meanings in technical documents
* minor refactoring, bug fixes, and documentation updates


## [0.6.0 - 2026-01-06](#060---2026-01-06)

* results now sorted by relevancy, proportion of words found, then date (newest first)
* can highlight terms in a page using [text fragments](https://developer.mozilla.org/docs/Web/URI/Reference/Fragment/Text_fragments)
* search field text is now selected to permit overtyping
* Documentation link now [staticsearch.com](https://staticsearch.com/)
* added `DEVNOTES.md` development notes
* [esbuild](https://esbuild.github.io/) update
* stopword lists added for Afrikaans (af), Croatian (hr), Czech (cs), Estonian (et), Hungarian (hu), Irish (ga), Latvian (lv), Lithuanian (lt), Malay (ms), Polish (pl), Romanian (ro), Slovak (sk), Somali (so), Swahili (sw), and Zulu (zu) courtesy of [Stopwords ISO](https://github.com/stopwords-iso)


## [0.5.0 - 2025-08-05](#050---2025-08-05)

* new `found` value in search results with the proportion of words used in the page (0.0 to 1.0). A page including two of four search words has a `found` value of 0.5.
* new `minfound` attribute (or `minFound` property) to limit results to a specific `found` value. Setting `minfound="1"` means a results page must contain all search words (logical AND).
* stopword lists added for Danish (da), Dutch (nl), Finnish (fi), French (fr), German (de), Italian (it), Norwegian (no), Portuguese (pt), Spanish (es), Swedish (sv), and Turkish (tr), courtesy of [Stopwords ISO](https://github.com/stopwords-iso)


## [0.4.0 - 2025-06-25](#040---2025-06-25)

* improved content indexing when no HTML `<main>` element is found
* set a log verbosity level: `0` errors only, `1` errors, status, or `2` all
* when no `searchdir` is set, the default is a `search` sub-directory of the `builddir`
* fixed issue where a `noindex` meta tag could be found on minified HTML
* smaller README with a link to documentation at [publican.dev/staticsearch/](https://publican.dev/staticsearch/)
* [ConCol](https://www.npmjs.com/package/concol) update


## [0.3.0 - 2025-06-12](#030---2025-06-12)

* extracts information in [schema.org structured data](https://schema.org/) when possible
* indexes and displays page dates and word counts
* `staticSearchResult()` now accepts an options object parameter
* indexer removes words found in code elements
* slightly faster and more robust English stemming algorithm
* development terms removed from English stop words
* minor CSS tweaks


## [0.2.1 - 2025-06-06](#021---2025-06-06)

* fixed Windows issue with dynamically loaded stem function
* fixed issue checking JavaScript reserved words in `stem_en.js`
* log shows indexing has started
* minor help updates


## [0.2.0 - 2025-06-05](#020---2025-06-05)

* the previous search is remembered when navigating to other pages
* identical indexes now use the same `version` number (SHA1 hash rather than date)
* `staticSearchInput()` and `staticSearchResult()` will not bind the same element twice
* missing element in `<static-search>` no longer causes an error
* fixed CLI parsing of `--ignorerobotfile` and `--ignorerobotmeta`
* uses [PerfPro](https://www.npmjs.com/package/perfpro) for performance monitoring
* uses [ConCol](https://www.npmjs.com/package/concol) for prettier console logging
* added `document` event information to README.md


## [0.1.1 - 2025-05-31](#011---2025-05-31)

* fixed performance logging clashes


## [0.1.0 - 2025-05-30](#010---2025-05-30)

* initial working version
