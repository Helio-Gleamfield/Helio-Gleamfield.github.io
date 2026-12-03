(() => {
  'use strict';
  const isChinese = document.documentElement.lang.toLowerCase().startsWith('zh');
  const tr = (english, chinese) => isChinese ? chinese : english;
  const configuration = window.RESEARCH_SITE || {};
  document.querySelectorAll('[data-repository]').forEach(link => {
    const repository = configuration.projects?.[link.dataset.repository];
    if (!repository || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/tree\/[\w./-]+)?\/?$/.test(repository.url)) return;
    const isPublic = repository.availability === 'public';
    const state = link.querySelector('.link-state');
    const label = link.querySelector('[data-repository-label]');
    if (state) {
      state.hidden = isPublic;
      state.textContent = tr('on request', '依许可提供');
    }
    if (isPublic) {
      link.href = repository.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (label) label.textContent = tr('View on GitHub', '在 GitHub 查看');
      link.removeAttribute('title');
      link.removeAttribute('aria-label');
    } else {
      // Keep the authored local resource / email destination. Private URLs
      // remain in configuration and are never used as visitor-facing links.
      link.removeAttribute('target');
      link.removeAttribute('rel');
      if (label) label.textContent = link.dataset.repositoryAction === 'request'
        ? tr('Request materials', '申请研究材料') : tr('GitHub & materials', 'GitHub 与研究材料');
      link.title = tr('Research materials may be shared upon request, subject to permission', '研究材料可在获得许可后提供');
    }
  });
  document.querySelectorAll('[data-repository-status]').forEach(element => {
    const repository = configuration.projects?.[element.dataset.repositoryStatus];
    element.textContent = repository?.availability === 'public'
      ? (repository.summary?.[isChinese ? 'zh' : 'en'] || tr('Research code and supporting materials on GitHub.', '研究代码与补充材料已在 GitHub 提供。'))
      : tr('Research materials may be shared upon request, subject to permission.', '研究材料可在获得许可后提供。');
  });
  document.querySelectorAll('[data-github-profile]').forEach(link => {
    if (/^https:\/\/github\.com\/[\w.-]+\/?$/.test(configuration.githubProfile || '')) link.href = configuration.githubProfile;
  });
  // Language editions are ordinary static URLs, including without JavaScript.
  // Carry the current section across a switch; demo controls use sessionStorage.
  const languageLinks = [...document.querySelectorAll('[data-language]')];
  const languageBases = languageLinks.map(link => link.getAttribute('href').split('#')[0]);
  const syncLanguageHash = () => languageLinks.forEach((link, index) => {
    link.setAttribute('href', languageBases[index] + window.location.hash);
  });
  syncLanguageHash();
  window.addEventListener('hashchange', syncLanguageHash);
  languageLinks.forEach(link => link.addEventListener('click', event => {
    if (link.hasAttribute('aria-current')) event.preventDefault();
  }));
  const sections = [...document.querySelectorAll('section[id]')];
  const sectionLinks = [...document.querySelectorAll('.section-nav a')];
  if (sections.length && sectionLinks.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach(entry => {
        sectionLinks.forEach(link => {
          if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, {rootMargin: '-12% 0px -65% 0px', threshold: 0});
    sections.forEach(section => observer.observe(section));
  }
})();

