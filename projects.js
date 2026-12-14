(() => {
  'use strict';

  const account = 'kayraozerk';
  const list = document.getElementById('repo-list');
  const status = document.getElementById('repo-status');
  const summaries = new Map([
    ['tkayraozerk-com', [
      'Projelerimi, hizmetlerimi ve özgeçmişimi Türkçe ve İngilizce sunduğum kişisel web sitem.',
      'My bilingual portfolio with projects, services and a CV in Turkish and English.'
    ]],
    ['leetCodes', [
      'LeetCode algoritma problemleri için yazdığım C++ çözümleri.',
      'My C++ solutions to algorithm problems on LeetCode.'
    ]],
    ['ClookBook', [
      'Kitaplarını ve okuma oturumlarını kaydederek okuma alışkanlıklarını takip edebileceğin bir web uygulaması.',
      'A web app for tracking reading habits by logging books and reading sessions.'
    ]],
    ['ENS491-492', [
      'Sabancı Üniversitesi’nde öğrencilerin ve çalışanların öğretim ödülleri için aday gösterebildiği web uygulaması.',
      'A web app for Sabancı University students and staff to nominate faculty for teaching awards.'
    ]],
    ['CS308-Project', [
      'Havayolu ekiplerinin uçuşları ve mürettebat görevlerini planladığı bir yönetim sistemi.',
      'A flight roster system for planning flights and assigning crew members.'
    ]],
    ['StudyTimeManager-Frontend', [
      'Çalışma oturumlarını takip eden ve hatırlatmalar gönderen Android uygulamasının arayüzü.',
      'An Android interface for tracking study sessions and receiving reminders.'
    ]],
    ['CS306-DBMS', [
      'Hastanelerin günlük işlemleri için MySQL tabanlı veritabanı tasarımı.',
      'A MySQL database design for daily hospital operations.'
    ]]
  ]);

  let repositories = [];
  let message = 'loading';

  function render() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
    const labels = window.TRANSLATIONS[lang].projects;
    status.textContent = message ? labels[message] : '';
    list.setAttribute('aria-busy', String(message === 'loading'));
    list.replaceChildren(...repositories.map(repo => {
      const card = document.createElement('a');
      card.className = 'repo-card';
      card.href = 'https://github.com/' + account + '/' + encodeURIComponent(repo.name);
      const meta = document.createElement('span');
      meta.className = 'repo-meta';
      meta.textContent = [repo.language || 'GitHub', repo.fork && 'Fork'].filter(Boolean).join(' · ');
      const heading = document.createElement('h3');
      heading.textContent = repo.name;
      const summary = document.createElement('p');
      summary.textContent = repo.description || summaries.get(repo.name)?.[lang === 'en' ? 1 : 0] || labels.open;
      card.append(meta, heading, summary);
      return card;
    }));
  }

  async function loadProjects() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const results = new Map();
    try {
      for (let page = 1; ; page++) {
        const endpoint = 'https://api.github.com/users/' + account + '/repos?per_page=100&sort=pushed&type=owner';
        const response = await fetch(endpoint + (page > 1 ? '&page=' + page : ''), {
          credentials: 'omit', signal: controller.signal
        });
        if (!response.ok) throw new Error('GitHub unavailable');
        const items = await response.json();
        if (!Array.isArray(items)) throw new Error('Invalid repository list');
        for (const repo of items) {
          if (repo.private !== false || repo.size === 0 || repo.name.toLowerCase() === account) continue;
          results.set(repo.name, repo);
        }
        if (items.length < 100) break;
      }
      repositories = Array.from(results.values());
      message = repositories.length ? '' : 'empty';
    } catch {
      message = 'error';
    } finally {
      clearTimeout(timer);
      render();
    }
  }

  document.addEventListener('i18n:changed', render);
  render();
  loadProjects();
})();
