// Language belongs to the URL; preferences only inform the optional suggestion.
(() => {
 const valid=value=>value==='fa'||value==='en';
 const language=valid(window.__staticLanguage)?window.__staticLanguage:(/\/(?:en|work-en)\.html$/.test(location.pathname)?'en':'fa');
 window.__initialLanguage=language;
 window.__languageReady=Promise.resolve(language);
})();
