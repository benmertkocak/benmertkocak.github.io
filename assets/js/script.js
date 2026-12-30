'use strict';

const $ = selector => document.querySelector(selector);
const sidebar = $('[data-sidebar]');
const contactButton = $('[data-sidebar-btn]');
const content = $('.main-content');

const contactDetails = $('.sidebar-info_more');
function showContacts(open) {
  if (!open) contactDetails.scrollTop = 0;
  sidebar.classList.toggle('active', open);
  contactButton.setAttribute('aria-expanded', String(open));
}

contactButton.onclick = () => showContacts(!sidebar.classList.contains('active'));
const emailLink = sidebar.querySelector('a[href^="mailto:"]');
const emailStatus = $('#email-status');
let copyTimer;
$('.copy-email').onclick = async () => {
  try {
    await navigator.clipboard.writeText(emailLink.textContent.trim());
    emailStatus.textContent = 'Copied!';
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(emailLink);
    emailStatus.textContent = 'Copy manually';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { emailStatus.textContent = 'Email'; }, 2500);
};
document.addEventListener('click', event => {
  if (!sidebar.contains(event.target)) showContacts(false);
  if (!event.target.closest('.filter-select-box')) toggleSelect(false);
});
content.addEventListener('scroll', () => {
  if (sidebar.classList.contains('active')) showContacts(false);
}, { passive: true });

function scrollToStart() {
  content.scrollTop = 0;
  window.scrollTo(0, 0);
}

// Use the visitor’s clock, including after a long stay or a tab switch.
const greeting = $('.greeting');
function greet() {
  const hour = new Date().getHours();
  const period = hour < 5 || hour >= 18 ? 'evening' : hour < 12 ? 'morning' : 'afternoon';
  if (greeting.dataset.period === period) return;
  const icon = element('ion-icon');
  icon.name = { morning: 'sunny-outline', afternoon: 'partly-sunny-outline', evening: 'moon-outline' }[period];
  icon.setAttribute('aria-hidden', 'true');
  greeting.dataset.period = period;
  greeting.replaceChildren(icon, 'Good ' + period + '!');
  greeting.hidden = false;
}
greet();
setInterval(greet, 60000);
document.addEventListener('visibilitychange', greet);

const links = document.querySelectorAll('[data-nav-link]');

// Normalized paths start at the bottom so each trace meets the ascending light.
function addTrace(parent, path, delay) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const outline = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('class', 'timeline-trace');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  outline.setAttribute('d', path);
  outline.setAttribute('pathLength', '1');
  outline.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(outline);
  parent.append(svg);
  parent.style.setProperty('--arrival', delay + 'ms');
}

for (const timeline of document.querySelectorAll('.timeline')) {
  const items = Array.from(timeline.querySelectorAll('.timeline-item')).reverse();
  items.forEach((item, i) => {
    addTrace(item, 'M24 46a22 22 0 1 1 0-44a22 22 0 1 1 0 44', 260 + i * 800);
  });
  addTrace(timeline.querySelector('.icon-box'),
    'M24 48H12A12 12 0 0 1 0 36V12A12 12 0 0 1 12 0H36A12 12 0 0 1 48 12V36A12 12 0 0 1 36 48Z',
    260 + (items.length - 1) * 800 + 570);
}

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const skills = Array.from(document.querySelectorAll('.skills-item'), row => ({
  row, label: row.querySelector('data'), bar: row.querySelector('.skill-progress-fill')
}));
function paintSkill(skill, progress) {
  const percent = Math.round(Number(skill.label.value) * progress);
  if (skill.label.textContent !== percent + '%') skill.label.textContent = percent + '%';
  skill.bar.style.transform = 'scaleX(' + progress + ')';
}

const skillObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting || motionPreference.matches || !entry.target.closest('.resume.active')) continue;
    skillObserver.unobserve(entry.target);
    const skill = skills.find(item => item.row === entry.target);
    const start = performance.now();
    function advance(now) {
      const elapsed = Math.min(1, Math.max(0, (now - start) / 1250));
      paintSkill(skill, 1 - (1 - elapsed) ** 2);
      if (elapsed < 1) skill.frame = requestAnimationFrame(advance);
    }
    skill.frame = requestAnimationFrame(advance);
  }
}, { threshold: .25 });

function resetSkills(active) {
  skillObserver.disconnect();
  for (const skill of skills) {
    cancelAnimationFrame(skill.frame);
    if (active && !motionPreference.matches) {
      paintSkill(skill, 0);
      skillObserver.observe(skill.row);
    } else {
      paintSkill(skill, 1);
    }
  }
}
motionPreference.addEventListener('change', () => resetSkills(Boolean($('.resume.active'))));

function navigate() {
  const page = Array.from(links).find(link => link.textContent.toLowerCase() === location.hash.slice(1)) || links[0];
  const name = page.textContent.toLowerCase();
  for (const link of links) {
    link.classList.toggle('active', link === page);
    if (link === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const article of document.querySelectorAll('[data-page]')) {
    article.classList.toggle('active', article.dataset.page === name);
  }
  showContacts(false);
  scrollToStart();
  resetSkills(name === 'resume');
  if (name === 'portfolio') loadProjects();
  if (name === 'blog') loadBlog();
}
for (const link of links) {
  link.onclick = () => {
    const name = link.textContent.toLowerCase();
    if (location.hash === '#' + name) navigate();
    else location.hash = name;
  };
}
window.addEventListener('hashchange', navigate);

const wideLayout = matchMedia('(min-width: 1250px)');

// Leave edge gestures, text selection, form controls and vertical scrolling to the browser.
let swipe;
content.addEventListener('touchstart', event => {
  swipe = null;
  if (wideLayout.matches || event.touches.length !== 1 ||
      event.target.closest('form, button, .filter-select-box, iframe, [contenteditable]')) return;
  const { clientX: x, clientY: y } = event.touches[0];
  if (x < 28 || x > innerWidth - 28) return;
  swipe = { x, y, time: event.timeStamp, top: content.scrollTop };
}, { passive: true });
content.addEventListener('touchcancel', () => { swipe = null; });
content.addEventListener('touchend', event => {
  const start = swipe;
  swipe = null;
  if (!start || event.touches.length || event.timeStamp - start.time > 650 ||
      Math.abs(content.scrollTop - start.top) > 8 || !window.getSelection().isCollapsed) return;
  const dx = event.changedTouches[0].clientX - start.x;
  const dy = event.changedTouches[0].clientY - start.y;
  if (Math.abs(dx) < Math.max(60, Math.min(110, innerWidth * .17), Math.abs(dy) * 2)) return;
  const current = Array.from(links).findIndex(link => link.classList.contains('active'));
  links[current - Math.sign(dx)]?.click();
}, { passive: true });

const form = $('form[action*="formspree"]');
const submit = $('[data-form-btn]');
const requiredText = form.querySelectorAll('[name="fullname"], [name="message"]');
function validate() {
  for (const field of requiredText) {
    field.setCustomValidity(field.value && !field.value.trim() ? 'Please enter more than spaces.' : '');
  }
  submit.disabled = form.matches(':invalid') || form.hasAttribute('aria-busy');
}
form.addEventListener('input', validate);
window.addEventListener('pageshow', validate);
form.onsubmit = async event => {
  event.preventDefault();
  validate();
  if (submit.disabled) return;
  form.setAttribute('aria-busy', 'true');
  validate();
  try {
    const response = await fetch(form.action, {
      method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error('Submission failed');
    form.style.display = 'none';
    const confirmation = $('.form-message');
    confirmation.style.display = 'block';
    if (confirmation.getClientRects().length) {
      confirmation.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      confirmation.dispatchEvent(new Event('message-sent'));
    }
  } catch {
    alert('Your message could not be sent. Please try again or contact me by email.');
  } finally {
    form.removeAttribute('aria-busy');
    validate();
  }
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function external(url) {
  const link = element('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function status(list, message, url, label) {
  const item = element('li', 'feed-status', message);
  if (url) {
    const link = external(url);
    link.textContent = label;
    item.append(link);
  }
  list.replaceChildren(item);
}

async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Unavailable');
  return response.json();
}

function paginate(list, controls, items, size, render, page = 1) {
  const count = Math.ceil(items.length / size);
  const start = (page - 1) * size;
  list.replaceChildren(...items.slice(start, start + size).map(render));
  controls.replaceChildren();
  if (count <= 1) return;
  function button(label, next) {
    const node = element('button', 'pagination-button', label);
    node.disabled = next < 1 || next > count;
    node.onclick = () => {
      paginate(list, controls, items, size, render, next);
      scrollToStart();
    };
    return node;
  }
  controls.append(button('Previous', page - 1),
    element('span', 'pagination-info', page + ' / ' + count), button('Next', page + 1));
}

const projects = $('#github-projects');
const controls = element('div', 'pagination-controls');
projects.after(controls);
const select = $('[data-select]');
let filter = 'All';
let repos;
let fetchingProjects = false;

function toggleSelect(open) {
  select.classList.toggle('active', open);
  select.setAttribute('aria-expanded', String(open));
}
select.onclick = () => toggleSelect(!select.classList.contains('active'));
for (const button of document.querySelectorAll('[data-filter-btn], [data-select-item]')) {
  button.onclick = () => {
    filter = button.textContent;
    $('[data-select-value]').textContent = filter;
    for (const tab of document.querySelectorAll('[data-filter-btn]')) {
      tab.classList.toggle('active', tab.textContent === filter);
    }
    toggleSelect(false);
    if (repos) renderProjects();
  };
}

function category(repo) {
  const tags = [repo.name, repo.description, ...(repo.topics || [])].join(' ').replace(/[-_]/g, ' ');
  if (/\b(machine learning|deep learning|ml|neural|regression|classification|prediction|clustering|scikit|tensorflow|pytorch|catboost|knn|svm)\b/i.test(tags)) return 'Machine Learning';
  if (/\b(data science|analysis|analytics|visualization|pandas|numpy|matplotlib|seaborn|plotly|eda)\b/i.test(tags) || repo.language === 'Jupyter Notebook') return 'Data Science';
  return repo.language === 'Python' ? 'Python' : 'Other';
}

// A stable contour pattern for each repository, drawn without external images.
function cover(repo) {
  const seed = Array.from(repo.name).reduce((n, ch) => (31 * n + ch.charCodeAt(0)) >>> 0, 0);
  const svgNS = 'http://www.w3.org/2000/svg';
  const art = document.createElementNS(svgNS, 'svg');
  art.setAttribute('viewBox', '0 0 320 200');
  art.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  art.setAttribute('aria-hidden', 'true');
  const frequency = 0.016 + (seed % 13) / 850;
  for (let i = 0; i < 22; i++) {
    const line = document.createElementNS(svgNS, 'path');
    let path = '';
    for (let x = 0; x <= 320; x += 4) {
      const curve = Math.sin(frequency * x + i / 10 + seed % 23);
      const y = 64 + 3.5 * i + 33 * curve + 14 * Math.cos(x / 21 - i / 14);
      path += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1);
    }
    line.setAttribute('d', path);
    art.append(line);
  }
  const mark = element('ion-icon');
  const symbols = [
    [/spotify|song|music/i, 'musical-notes'], [/speed|traffic/i, 'car-sport'],
    [/weather/i, 'partly-sunny'], [/crm/i, 'people'], [/chart|plot/i, 'bar-chart'],
    [/ajanda/i, 'calendar'], [/game|oyun/i, 'game-controller'], [/password/i, 'key']
  ];
  const match = symbols.find(([pattern]) => pattern.test(repo.name));
  mark.name = (match?.[1] || (category(repo) === 'Machine Learning' ? 'git-network' : 'code-slash')) + '-outline';
  mark.className = 'project-mark';
  mark.setAttribute('aria-hidden', 'true');
  return [art, mark];
}

function projectCard(repo) {
  const item = element('li', 'project-item active');
  const link = external('https://github.com/benmertkocak/' + encodeURIComponent(repo.name));
  const figure = element('figure', 'project-img');
  const box = element('div', 'project-item-icon-box');
  const icon = element('ion-icon');
  icon.name = 'logo-github';
  box.append(icon);
  figure.append(...cover(repo), box);
  const title = element('h3', 'project-title', repo.name.replace(/[-_]/g, ' '));
  title.title = repo.name;
  const stats = element('div', 'repo-stats');
  for (const [name, value] of [['star', repo.stargazers_count], ['git-branch', repo.forks_count], ['code-slash', repo.language]]) {
    if (value == null) continue;
    const symbol = element('ion-icon');
    symbol.name = name + '-outline';
    const stat = element('span');
    stat.append(symbol, String(value));
    stats.append(stat);
  }
  link.append(figure, title, element('p', 'project-category', category(repo)), stats);
  item.append(link);
  return item;
}

function renderProjects() {
  const matches = repos.filter(repo => filter === 'All' || category(repo) === filter);
  paginate(projects, controls, matches, 6, projectCard);
  if (!matches.length) status(projects, 'No projects in this category yet.');
}

async function loadProjects() {
  if (repos || fetchingProjects) return;
  fetchingProjects = true;
  status(projects, 'Loading repositories…');
  try {
    const data = await json('https://api.github.com/users/benmertkocak/repos?sort=updated&per_page=100');
    repos = data.filter(repo => !repo.fork && !repo.name.startsWith('benmertkocak'))
      .sort((a, b) => b.stargazers_count - a.stargazers_count);
    renderProjects();
  } catch {
    status(projects, 'Unable to load projects.', 'https://github.com/benmertkocak', 'View on GitHub');
  } finally {
    fetchingProjects = false;
  }
}

function mediumUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && /(^|\.)medium\.com$/.test(url.hostname)) return url.href;
  } catch { /* Ignore invalid feed links. */ }
}

function postCard(post) {
  const item = element('li', 'blog-post-item');
  const link = external(mediumUrl(post.link));
  const banner = element('figure', 'blog-banner-box');
  const source = mediumUrl(post.thumbnail) || mediumUrl(post.content?.match(/<img[^>]*src="([^"]+)"/i)?.[1]);
  if (source) {
    const image = element('img');
    image.alt = '';
    image.loading = 'lazy';
    image.onerror = () => image.remove();
    image.src = source;
    banner.append(image);
  }
  const body = element('div', 'blog-content');
  const meta = element('div', 'blog-meta');
  const date = new Date(post.pubDate.replace(' ', 'T')).toLocaleDateString('en-GB',
    { day: 'numeric', month: 'long', year: 'numeric' });
  meta.append(element('p', 'blog-category', post.categories?.[0] || 'Blog'),
    element('span', 'dot'), element('time', '', date));
  const excerpt = (post.description || post.content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  body.append(meta, element('h3', 'h3 blog-item-title', post.title),
    element('p', 'blog-text', excerpt.length > 200 ? excerpt.slice(0, 200) + '…' : excerpt));
  link.append(banner, body);
  item.append(link);
  return item;
}

let blogStarted = false;
async function loadBlog() {
  if (blogStarted) return;
  blogStarted = true;
  const list = $('#blog-posts-list');
  status(list, 'Loading Medium posts…');
  try {
    const feed = encodeURIComponent('https://medium.com/feed/@benmertkocak');
    const data = await json('https://api.rss2json.com/v1/api.json?rss_url=' + feed);
    const posts = data.items.filter(post => mediumUrl(post.link));
    if (!posts.length) throw new Error('No posts');
    paginate(list, $('#blog-pagination-controls'), posts, 4, postCard);
  } catch {
    blogStarted = false;
    status(list, 'Unable to load posts.', 'https://medium.com/@benmertkocak', 'Read on Medium');
  }
}

navigate();
