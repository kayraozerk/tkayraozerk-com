(() => {
  'use strict';

  const account = 'kayraozerk';
  const cacheKey = 'tko-projects-v1';
  const hiddenRepositories = new Set([
    'leetcodes', 'clookbook', 'studytimemanager', 'studytimemanagerfrontend',
    'mypet', 'expectmorerememberless', 'expectmorerememberlesseeg'
  ]);
  const list = document.getElementById('repo-list');
  const status = document.getElementById('repo-status');
  const featured = new Map([
    ['tkayraozerk-com', {
      logo: 'tkayraozerk-com.svg',
      tr: ['tkayraozerk-com', 'Projelerimi, hizmetlerimi ve özgeçmişimi Türkçe ve İngilizce sunduğum kişisel web sitem.'],
      en: ['tkayraozerk-com', 'My bilingual portfolio with projects, services and a CV in Turkish and English.']
    }],
    ['ENS491-492', {
      logo: 'sabanci-university.png',
      tr: ['Teaching Awards', 'Sabancı Üniversitesi’nde öğrencilerin ve çalışanların öğretim ödülleri için aday gösterebildiği web uygulaması.'],
      en: ['Teaching Awards', 'A web app for Sabancı University students and staff to nominate faculty for teaching awards.']
    }],
    ['CS308-Project', {
      icon: 'flight-rooster.svg',
      tr: ['Flight Rooster', 'Havayolu ekiplerinin uçuşları ve mürettebat görevlerini planladığı bir yönetim sistemi.'],
      en: ['Flight Rooster', 'A flight roster system for planning flights and assigning crew members.']
    }],
    ['CS306-DBMS', {
      icon: 'hospitaldb.svg',
      tr: ['HospitalDB', 'Hastanelerin günlük işlemleri için MySQL tabanlı veritabanı tasarımı.'],
      en: ['HospitalDB', 'A MySQL database design for daily hospital operations.']
    }],
    ['klipper-tr', {
      logo: 'klipper.svg',
      tr: ['Klipper', 'Uzun Türkçe kayıtları çevrimdışı olarak altyazılı dikey kliplere dönüştüren masaüstü uygulaması.'],
      en: ['Klipper', 'A desktop app that turns long Turkish recordings into captioned vertical clips offline.']
    }]
  ]);

  let repositories = Array.from(featured.keys(), name => ({ name }));
  let message = 'loading';

  function render() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'tr';
    const labels = window.TRANSLATIONS[lang].projects;
    status.textContent = message ? labels[message] : '';
    list.replaceChildren(...repositories.map(repo => {
      const card = document.createElement('a');
      card.className = 'repo-card';
      card.href = 'https://github.com/' + account + '/' + encodeURIComponent(repo.name);
      const meta = document.createElement('span');
      meta.className = 'repo-meta';
      meta.textContent = [repo.language || 'GitHub', repo.fork && 'Fork'].filter(Boolean).join(' · ');
      const heading = document.createElement('h3');
      const project = featured.get(repo.name);
      const [title, description] = project?.[lang] || [];
      heading.textContent = title || repo.name;
      const summary = document.createElement('p');
      summary.textContent = description || repo.description || labels.open;
      if (project?.logo || project?.icon) {
        const content = document.createElement('div');
        content.className = 'repo-card-content';
        const visual = document.createElement('span');
        visual.className = 'project-visual repo-visual';
        visual.setAttribute('aria-hidden', 'true');
        if (project.logo) {
          visual.dataset.logo = repo.name;
          const image = document.createElement('img');
          image.src = 'contents/logos/' + project.logo;
          image.alt = '';
          visual.append(image);
        } else {
          visual.classList.add('repo-icon');
          visual.style.setProperty('--repo-icon', 'url("contents/logos/' + project.icon + '")');
        }
        const copy = document.createElement('div');
        copy.append(meta, heading, summary);
        content.append(visual, copy);
        card.append(content);
      } else {
        card.append(meta, heading, summary);
      }
      return card;
    }));
  }

  function isVisibleRepository(repo) {
    if (repo?.private !== false || repo.size === 0 || typeof repo.name !== 'string') return false;
    if (!/^[a-z0-9_.-]+$/i.test(repo.name)) return false;
    const name = repo.name.toLowerCase();
    const normalized = name.replace(/[^a-z0-9]/g, '');
    return Boolean(normalized) && name !== account && !hiddenRepositories.has(normalized);
  }

  function readCache() {
    try {
      return JSON.parse(localStorage.getItem(cacheKey)) || {};
    } catch {
      return {};
    }
  }

  function writeCache(value) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(value));
    } catch {}
  }

  async function loadProjects() {
    const cached = readCache();
    if (cached.expiresAt > Date.now()) {
      if (Array.isArray(cached.repositories)) {
        repositories = cached.repositories.filter(isVisibleRepository);
        message = repositories.length ? '' : 'empty';
      } else {
        message = 'featured';
      }
      render();
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const results = new Map();
    let retryDelay = 60000;
    try {
      const endpoint = 'https://api.github.com/users/' + account + '/repos?per_page=100&sort=pushed&type=owner';
      for (let page = 1; ; page++) {
        const response = await fetch(endpoint + (page > 1 ? '&page=' + page : ''), {
          credentials: 'omit', signal: controller.signal
        });
        if (response.status === 403 || response.status === 429) {
          const retryAfter = Number(response.headers.get('Retry-After')) * 1000;
          const resetAt = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
          const quotaDelay = response.headers.get('X-RateLimit-Remaining') === '0' ? resetAt - Date.now() : 0;
          retryDelay = Math.min(60 * 60000, Math.max(5 * 60000, retryAfter, quotaDelay));
        }
        if (!response.ok) throw new Error('GitHub unavailable');
        const items = await response.json();
        if (!Array.isArray(items)) throw new Error('Invalid repository list');
        for (const repo of items.filter(isVisibleRepository)) {
          const { name, private: isPrivate, size, language, fork, description } = repo;
          results.set(name, { name, private: isPrivate, size, language, fork, description });
        }
        if (items.length < 100) break;
      }
      repositories = Array.from(results.values());
      message = repositories.length ? '' : 'empty';
      writeCache({ expiresAt: Date.now() + 15 * 60000, repositories });
    } catch {
      message = 'featured';
      writeCache({ expiresAt: Date.now() + retryDelay });
    } finally {
      clearTimeout(timer);
      render();
    }
  }

  document.addEventListener('i18n:changed', render);
  render();
  loadProjects();
})();
