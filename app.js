'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const view = $('#view');

function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value == null || value === false) continue;
        if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.filter(child => child != null));
    return node;
}

/* ---------- What you saved (kept in this browser) ---------- */

const STORE = 'movies-v2';
function readStore() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORE)) || {};
        return {
            likes: saved.likes || {}, shortlist: saved.shortlist || {}, lists: saved.lists || [],
            booking: saved.booking || null,
        };
    } catch {
        return { likes: {}, shortlist: {}, lists: [], booking: null };
    }
}
let store = readStore();

// Always change the latest saved copy, so two open tabs don't undo each other.
function change(edit) {
    store = readStore();
    edit(store);
    try {
        localStorage.setItem(STORE, JSON.stringify(store));
    } catch {
        toast('Could not save: this browser is blocking or out of storage');
        store = readStore();
    }
    refreshButtons();
}
function toggle(group, item) {
    const adding = !store[group][item.id];
    change(s => { if (adding) s[group][item.id] = item; else delete s[group][item.id]; });
    return adding;
}
addEventListener('storage', event => {
    if (event.key === STORE) { store = readStore(); refreshButtons(); }
});

function refreshButtons() {
    const saved = new Set(store.lists.flatMap(list => Object.keys(list.items)));
    for (const button of document.querySelectorAll('.act')) {
        const { act, id } = button.dataset;
        const on = act === 'save' ? saved.has(id)
            : act === 'finalise' ? store.booking?.item.id === id : id in store[act];
        button.setAttribute('aria-pressed', on);
    }
    for (const badge of document.querySelectorAll('[data-count]')) {
        badge.textContent = Object.keys(store[badge.dataset.count]).length || '';
    }
    $('#my-tickets').hidden = !store.booking;
}

let toastTimer;
function toast(text) {
    $('#toast').textContent = text;
    $('#toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 2500);
}

/* ---------- Catalogue ---------- */

const KINDS = {
    movie: 'Movies', series: 'Series', mini: 'Mini-series', short: 'Short films',
    tvmovie: 'TV movies', special: 'Specials & videos',
};
const KIND_ONE = {
    movie: '', series: 'Series', mini: 'Mini-series', short: 'Short film', tvmovie: 'TV movie', special: 'Special',
};
const YEAR = new Date().getFullYear();

// Browsers don't let a page opened by double-clicking (file://) read the files next to it,
// so in that case the catalogue comes from the live site.
const DATA = location.protocol === 'file:' ? 'https://ourwebhub.github.io/movies-v2/data' : 'data';
const files = {};
function load(name) {
    files[name] ??= fetch(`${DATA}/${name}.json`, { cache: 'no-cache' }).then(reply => {
        if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
        return reply.json();
    }).catch(error => { delete files[name]; throw error; });
    return files[name];
}

let meta;
const catalogue = {};   // kind -> columns; the "more" file is joined on when asked for
const full = new Set();
async function getKind(kind) {
    catalogue[kind] ??= await load(`${kind}-core`);
    return catalogue[kind];
}
async function getEverything(kind) {
    const [core, more] = await Promise.all([getKind(kind), load(`${kind}-more`)]);
    if (full.has(kind)) return;
    catalogue[kind] = Object.fromEntries(Object.keys(core).map(c => [c, core[c].concat(more[c])]));
    full.add(kind);
    delete files[`${kind}-more`];
}

const imdbId = n => 'tt' + String(n).padStart(7, '0');
const itemAt = (data, i, kind) => ({
    id: imdbId(data.id[i]), t: data.t[i], y: data.y[i], r: data.r[i], v: data.v[i],
    m: data.m[i], g: data.g[i], l: data.l[i], k: kind,
});
const genreBit = name => 1 << meta.genres.indexOf(name);
const langBit = code => 1 << meta.languages.findIndex(([c]) => c === code);

// A 9.8 from 100 people shouldn't beat an 8.9 from a million.
const fairRating = (r, v, trust) => (r * v + 62 * trust) / (v + trust);
const SORTS = {
    popular: ['Popular now', (d, i) => d.v[i] / Math.max(1, YEAR - d.y[i] + 1) ** 1.3],
    rated: ['Top rated', (d, i) => fairRating(d.r[i], d.v[i], 3000)],
    voted: ['Most voted', (d, i) => d.v[i]],
    newest: ['Newest', (d, i) => d.y[i] * 1e8 + d.v[i]],
};
const PERIODS = {
    '': 'Any year', new: `${YEAR - 1}–${YEAR}`, 2020: '2020s', 2010: '2010s', 2000: '2000s', 1990: '1990s', old: 'Before 1990',
};
function inPeriod(year, period) {
    if (!period) return true;
    if (period === 'new') return year >= YEAR - 1;
    if (period === 'old') return year > 0 && year < 1990;
    return year >= +period && year < +period + 10;
}

function select(data, { genre, lang, period, sort }) {
    const g = genre ? genreBit(genre) : 0, l = lang ? langBit(lang) : 0;
    const score = (SORTS[sort] || SORTS.popular)[1];
    const picked = [];
    for (let i = 0; i < data.id.length; i++) {
        if ((!g || data.g[i] & g) && (!l || data.l[i] & l) && inPeriod(data.y[i], period)) {
            picked.push([score(data, i), i]);
        }
    }
    return picked.sort((a, b) => b[0] - a[0]).map(pair => pair[1]);
}

/* ---------- Cards ---------- */

const ICONS = {
    finalise: '<path d="M3 7h18v3.5a1.8 1.8 0 0 0 0 3.5V17H3v-3a1.8 1.8 0 0 0 0-3.5zM14.5 7v2M14.5 11v2M14.5 15v2"/>',
    shortlist: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
    likes: '<path d="M12 20.5S3.5 15.6 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.3-8.5 11.2-8.5 11.2z"/>',
    save: '<path d="M3 6h13M3 11h13M3 16h7M17 14v7M13.5 17.5h7"/>',
};
function actButton(act, className, label, item) {
    const button = el('button', {
        class: `act ${className}`, type: 'button', title: label, 'aria-label': `${label}: ${item.t}`,
        'aria-pressed': 'false', 'data-act': act, 'data-id': item.id,
        onclick: () => {
            if (act === 'save') return openSave(item);
            if (act === 'finalise') return openFinalise(item);
            const added = toggle(act, item);
            const where = act === 'likes' ? 'Liked' : 'your shortlist';
            toast(added ? (act === 'likes' ? 'Liked' : `Added to ${where}`) : `Removed from ${where}`);
        },
    });
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[act]}</svg>`;
    return button;
}

function card(item, why) {
    const href = IMDb.link(item.id);
    const poster = el('a', { class: 'poster', href, target: '_blank', rel: 'noopener', tabindex: '-1', 'aria-hidden': 'true' },
        el('span', { class: 'noposter' }, item.t));
    IMDb.lazyPoster(poster, item.id);
    const facts = [
        item.y || null, KIND_ONE[item.k] || null, item.r ? `★ ${(item.r / 10).toFixed(1)}` : null,
        item.m ? (item.m >= 60 ? `${Math.floor(item.m / 60)}h ${item.m % 60}m` : `${item.m}m`) : null,
    ];
    return el('article', { class: 'card' },
        el('div', { class: 'thumb' }, poster,
            actButton('finalise', 'finalise', 'Finalise for movie night', item),
            actButton('shortlist', 'shortlist', 'Shortlist', item),
            actButton('save', 'save', 'Save to a list', item),
            actButton('likes', 'like', 'Like', item)),
        el('h3', {}, el('a', { href, target: '_blank', rel: 'noopener' }, item.t)),
        el('p', {}, facts.filter(Boolean).join(' · ')),
        why ? el('p', { class: 'why' }, why) : null);
}

// Adds cards a page at a time as you scroll.
let scroller;
function endlessGrid(count, make) {
    const grid = el('div', { class: 'grid' }), end = el('div');
    let shown = 0;
    const page = () => {
        const cards = [];
        for (const stop = Math.min(shown + 48, count); shown < stop; shown++) cards.push(make(shown));
        grid.append(...cards);
        refreshButtons();
        if (shown >= count) scroller.disconnect();
    };
    scroller?.disconnect();
    scroller = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        page();
        // Re-observe, so a tall screen that still shows the end gets another page.
        if (shown < count) { scroller.unobserve(end); scroller.observe(end); }
    }, { rootMargin: '600px' });
    page();
    if (shown < count) scroller.observe(end);
    return [grid, end];
}
const itemsGrid = items => endlessGrid(items.length, i => card(items[i]));
const newestFirst = group => Object.values(group).reverse();

/* ---------- "Save to list" box ---------- */

const dialog = $('#save');
let saving;
function openSave(item) {
    saving = item;
    $('#save-name').textContent = item.t;
    drawSaveLists();
    dialog.showModal();
}
function drawSaveLists() {
    $('#save-lists').replaceChildren(...store.lists.map(list => el('label', {},
        el('input', {
            type: 'checkbox', checked: saving.id in list.items,
            onchange: event => {
                const on = event.target.checked;
                change(s => {
                    const target = s.lists.find(other => other.id === list.id);
                    if (!target) return;
                    if (on) target.items[saving.id] = saving; else delete target.items[saving.id];
                });
                toast(on ? `Saved to ${list.name}` : `Removed from ${list.name}`);
            },
        }), list.name)));
}
function createList(name, item) {
    if (store.lists.some(list => list.name.toLowerCase() === name.toLowerCase())) {
        toast(`You already have a list called ${name}`);
        return false;
    }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    change(s => s.lists.push({ id, name, items: item ? { [item.id]: item } : {} }));
    return true;
}
$('#new-list').addEventListener('submit', event => {
    event.preventDefault();
    const input = event.target.elements.name, name = input.value.trim();
    if (!name || !createList(name, saving)) return;
    input.value = '';
    drawSaveLists();
    toast(`Saved to ${name}`);
});
$('.done', dialog).addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

/* ---------- Finalising and tickets ---------- */

const pick = options => options[Math.floor(Math.random() * options.length)];
const SCREENS = ['Screen 1 (the only one)', 'Screen 2: The Good Sofa', 'Screen 4: Blanket Fort', 'Screen 7: Lights Off, No Excuses'];
// One line per ticket, so they always work together. The third is for a group of three.
const SEAT_PERKS = [
    ['Remote control rights', 'Remote control complaints', 'Remote control finder'],
    ['Official popcorn holder', 'Known popcorn thief', 'Popcorn refill department'],
    ['Will cry first', 'Will deny crying', 'In charge of tissues'],
    ['Owns the blanket', 'Will steal the blanket', 'Gets one corner of the blanket'],
    ['Asks “who is that?”', 'Also has no idea who that is', 'Knows, and will spoil it'],
    ['Stays awake till the end', 'Asleep by the interval', 'Asleep by the opening credits'],
];
const PRICES = ['₹0 + one hug', 'One bowl of popcorn', 'Two samosas, non-negotiable', 'Free (you owe me chai)'];
const WARNINGS = {
    Horror: 'Hand-holding is compulsory during jump scares.',
    Romance: 'Management is not responsible for sudden cuddling.',
    Animation: 'Adults may cry. Children will judge.',
    Comedy: 'Laughing before the punchline will be fined.',
    Mystery: 'Guessing the killer out loud costs one snack.',
    Thriller: 'Please grip the armrest, not your neighbour. Or do.',
    Action: 'Do not attempt the stunts on the sofa.',
    'Sci-Fi': 'Pausing to explain the science is limited to twice.',
    Documentary: 'You will say “did you know” for a week.',
    Drama: 'Tissues are sold separately.',
};
const RULES = [
    'No refunds, no exchanges, no “let’s watch something else”.',
    'Phones caught glowing will be confiscated.',
    'Latecomers must bring dessert.',
    'Snoring voids this ticket.',
];

const pad = n => String(n).padStart(2, '0');
const localTime = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
function nextShow() {
    const show = new Date();
    if (show.getHours() >= 21) show.setDate(show.getDate() + 1);
    show.setHours(21, 0, 0, 0);
    return localTime(show);
}

function book(item, count) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = () => Array.from({ length: 6 }, () => pick([...letters])).join('');
    const row = pick([...'ABCDEFGHJK']), seat = 1 + Math.floor(Math.random() * 17);
    const mood = Object.keys(WARNINGS).find(genre => item.g & genreBit(genre));
    const perks = pick(SEAT_PERKS);
    return {
        item, when: nextShow(), screen: pick(SCREENS), price: pick(PRICES), id: code(),
        warning: WARNINGS[mood] || 'Side effects may include quoting this for weeks.',
        rule: ['series', 'mini'].includes(item.k) ? '“Just one more episode” is legally binding.' : pick(RULES),
        seats: Array.from({ length: count }, (_, n) => ({ seat: `${row}${seat + n}`, perk: perks[n], no: code() })),
    };
}

const finaliseBox = $('#finalise');
let finalising;
function openFinalise(item) {
    if (store.booking?.item.id === item.id) { location.hash = '#/tickets'; return; }
    finalising = item;
    $('#finalise-title').textContent = `Finalise ${item.t} for movie night?`;
    $('#finalise-note').textContent = store.booking
        ? `This replaces your tickets for ${store.booking.item.t}.` : 'Your tickets get printed next. No backing out after this.';
    $('#finalise-ask').hidden = false;
    $('#finalise-count').hidden = true;
    finaliseBox.showModal();
}
$('#finalise-no').addEventListener('click', () => finaliseBox.close());
finaliseBox.addEventListener('click', event => { if (event.target === finaliseBox) finaliseBox.close(); });
$('#finalise-yes').addEventListener('click', () => {
    $('#finalise-title').textContent = 'How many tickets?';
    $('#finalise-note').textContent = finalising.t;
    $('#finalise-ask').hidden = true;
    $('#finalise-count').hidden = false;
    $('[data-tickets]', finaliseBox).focus();
});
$('.cancel', finaliseBox).addEventListener('click', () => finaliseBox.close());
for (const button of finaliseBox.querySelectorAll('[data-tickets]')) {
    button.addEventListener('click', () => {
        finaliseBox.close();
        change(s => { s.booking = book(finalising, +button.dataset.tickets); });
        if (store.booking?.item.id === finalising.id) location.hash = '#/tickets';
    });
}

function barcode(text) {
    // Decorative: bar widths come from the ticket number, so each ticket keeps its own pattern.
    let x = 0, bars = '';
    for (const letter of text.repeat(4)) {
        const n = letter.charCodeAt(0);
        bars += `<rect x="${x}" width="${1 + n % 3}" height="40"/>`;
        x += 3 + n % 3 + (n >> 2) % 3;
    }
    const holder = el('div', { class: 'barcode', 'aria-hidden': 'true' });
    holder.innerHTML = `<svg viewBox="0 0 ${x} 40" preserveAspectRatio="none">${bars}</svg>`;
    return holder;
}

function ticket(booking, { seat, perk, no }) {
    const { item } = booking, when = new Date(booking.when);
    const date = when.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const time = when.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
    const poster = el('div', { class: 'poster' }, el('span', { class: 'noposter' }, item.t));
    IMDb.lazyPoster(poster, item.id);
    const fact = (name, value, wide) => el('div', { class: wide && 'wide' }, el('dt', {}, name), el('dd', {}, value));
    const about = [item.y, KIND_ONE[item.k], item.m && `${item.m} min`].filter(Boolean).join(' · ');
    return el('article', { class: 'ticket', 'aria-label': `Ticket for ${item.t}, seat ${seat}` },
        el('div', { class: 'ticket-poster' }, poster),
        el('div', { class: 'ticket-main' },
            el('p', { class: 'cinema' }, 'Movie Night Cinemas'),
            el('h2', {}, item.t),
            about ? el('p', { class: 'about' }, about) : null,
            el('dl', {},
                fact('Date', date), fact('Show', time), fact('Seat', seat), fact('Price', booking.price),
                fact('Screen', booking.screen, true), fact('Seat duties', perk, true)),
            el('p', { class: 'small' }, `${booking.warning} ${booking.rule}`)),
        el('div', { class: 'stub' },
            el('strong', {}, 'Admit one'), el('span', { class: 'seat' }, seat),
            el('span', {}, `${date}, ${time}`),
            barcode(no), el('span', { class: 'number' }, `${booking.id}-${no}`)));
}

function ticketsPage() {
    const { booking } = store;
    if (!booking) {
        return ['Tickets', back('#/', '← Titles'), el('h1', {}, 'Your tickets'),
            el('p', { class: 'empty' }, 'No tickets yet. Tap the ticket at the top left of a poster to finalise it.')];
    }
    const tickets = el('div', { class: 'tickets' });
    const draw = () => tickets.replaceChildren(...store.booking.seats.map(seat => ticket(store.booking, seat)));
    draw();
    return ['Tickets', back('#/', '← Titles'), el('h1', {}, 'It’s a date. Here are your tickets 🎟️'),
        el('div', { class: 'filters' },
            el('label', { class: 'when' }, 'Movie night is on ', el('input', {
                type: 'datetime-local', value: booking.when,
                onchange: event => {
                    const { value } = event.target;
                    if (!value || !store.booking) return;
                    change(s => { if (s.booking) s.booking.when = value; });
                    if (store.booking) draw();
                },
            })),
            el('button', {
                class: 'button', type: 'button',
                onclick: () => {
                    if (!confirm('Tear up these tickets?')) return;
                    change(s => { s.booking = null; });
                    render();
                },
            }, 'Tear up tickets')),
        tickets];
}

/* ---------- Recommendations ---------- */

// Each title is compared with everything you liked: shared genres (rare ones count more),
// language, cast or director, and era. Its three closest matches plus its rating decide the order.
async function recommend(kind) {
    const likes = Object.values(store.likes);
    const kinds = [...new Set([kind, ...likes.map(item => item.k)])];
    const loaded = await Promise.all(kinds.map(async k => {
        const [core, people] = await Promise.all([load(`${k}-core`), load(`${k}-people`)]);
        return [k, { core, people }];
    }));
    const data = Object.fromEntries(loaded);
    const { core, people } = data[kind];

    const total = core.id.length, seen = meta.genres.map(() => 0);
    for (const mask of core.g) for (let b = 0; b < seen.length; b++) if (mask >> b & 1) seen[b]++;
    const weight = seen.map(n => Math.log(1 + total / (n + 1)));
    const cache = new Map();
    const weigh = mask => {
        if (!cache.has(mask)) cache.set(mask, weight.reduce((sum, w, b) => mask >> b & 1 ? sum + w : sum, 0));
        return cache.get(mask);
    };

    const tastes = likes.map(item => {
        const from = data[item.k], at = from.core.id.indexOf(+item.id.slice(2));
        return {
            title: item.t, y: item.y || from.core.y[at] || 0,
            g: from.core.g[at] ?? item.g, l: from.core.l[at] ?? item.l,
            people: new Set(from.people[at] || []),
        };
    }).filter(taste => taste.g || taste.people.size);
    if (!tastes.length) return [];

    const liked = new Set(likes.map(item => +item.id.slice(2)));
    const ranked = [];
    for (let i = 0; i < total; i++) {
        if (liked.has(core.id[i])) continue;
        let best = [0, 0, 0], why = 0;
        for (let n = 0; n < tastes.length; n++) {
            const taste = tastes[n];
            const either = weigh(taste.g | core.g[i]);
            let score = either ? 3 * weigh(taste.g & core.g[i]) / either : 0;
            if (taste.l & core.l[i]) score += 2;
            let shared = 0;
            for (const person of people[i]) if (taste.people.has(person)) shared++;
            score += 1.2 * Math.min(shared, 2);
            if (taste.y && core.y[i]) score += Math.max(0, 1 - Math.abs(taste.y - core.y[i]) / 20);
            if (score > best[0]) { best = [score, best[0], best[1]]; why = n; }
            else if (score > best[1]) best = [best[0], score, best[1]];
            else if (score > best[2]) best[2] = score;
        }
        const quality = (fairRating(core.r[i], core.v[i], 1000) - 60) / 10;
        ranked.push([best[0] + .3 * best[1] + .2 * best[2] + 1.2 * quality, i, why]);
    }
    ranked.sort((a, b) => b[0] - a[0]);

    // No single like may fill the page: after its share, its other matches wait their turn.
    const share = Math.max(6, Math.ceil(60 / tastes.length)), used = {}, first = [], later = [];
    for (const row of ranked.slice(0, 1000)) {
        used[row[2]] = (used[row[2]] || 0) + 1;
        (used[row[2]] <= share ? first : later).push(row);
    }
    return [...first, ...later].slice(0, 240)
        .map(([, i, why]) => ({ item: itemAt(core, i, kind), why: `Because you liked ${tastes[why].title}` }));
}

/* ---------- Pages ---------- */

const POTTER = [241527, 295297, 304141, 330373, 373889, 417741, 926084, 1201607];
const COLLECTIONS = { potter: ['Harry Potter', POTTER], hehe: ['Hehe 😜😅', [2322441, 4465564, 4477536]] };   // hehe: only the joke links to it
const HIDDEN_TILES = ['Short', 'News', 'Talk-Show', 'Game-Show', 'Reality-TV'];   // still in the genre filter
const TILE_NAMES = { Romance: 'Romance / Rom-Com', Family: 'Kids & Family' };
const TILE_ORDER = ['Action', 'Comedy', 'Mystery', 'Horror', 'Family', 'Romance'];

const back = (href = '#/genres', text = '← Genres') => el('a', { class: 'back', href }, text);
const url = (path, params) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
    return `#/${path}${query.size ? '?' + query : ''}`;
};
const kindChips = (path, current, params = {}) => el('div', { class: 'chips' }, ...Object.entries(KINDS).map(([kind, name]) =>
    el('a', { href: url(path, { ...params, type: kind }), 'aria-current': kind === current && 'true' }, name)));

async function genresPage() {
    const movies = await getKind('movie');
    const used = new Set([...POTTER, ...Marvel.all.map(m => +m.id.slice(2))]);
    const tile = (name, href, id) => {
        const poster = el('div', { class: 'poster' });
        IMDb.lazyPoster(poster, imdbId(id));
        return el('a', { class: 'tile', href }, poster, el('strong', {}, name));
    };
    const byVotes = select(movies, { sort: 'popular' });
    const names = [...TILE_ORDER, ...meta.genres.filter(g => !TILE_ORDER.includes(g) && !HIDDEN_TILES.includes(g))];
    const tiles = names.map(name => {
        const bit = genreBit(name);
        const top = byVotes.find(i => movies.g[i] & bit && !used.has(movies.id[i]));
        used.add(movies.id[top]);
        return tile(TILE_NAMES[name] || name, url('browse', { genre: name }), movies.id[top]);
    });
    const collections = [tile('Marvel', '#/collection/marvel', 4154796), tile('Harry Potter', '#/collection/potter', POTTER.at(-1))];
    tiles.splice(TILE_ORDER.length, 0, ...collections);
    return ['Genres', el('h1', {}, 'Genre Pleech 😁'), kindChips('browse', null), el('div', { class: 'tiles' }, ...tiles)];
}

async function browsePage(params) {
    const kind = KINDS[params.type] ? params.type : 'movie';
    const data = await getKind(kind);
    const genre = meta.genres.includes(params.genre) ? params.genre : '';
    const lang = meta.languages.some(([code]) => code === params.lang) ? params.lang : '';
    const wanted = { genre, lang, period: params.period in PERIODS ? params.period : '', sort: params.sort in SORTS ? params.sort : 'popular' };
    const picked = select(data, wanted);

    const dropdown = (key, label, options) => el('select', {
        'aria-label': label,
        onchange: event => { location.hash = url('browse', { ...params, type: kind, [key]: event.target.value }); },
    }, ...options.map(([value, text]) => el('option', { value, selected: String(wanted[key]) === value }, text)));

    const langName = meta.languages.find(([code]) => code === lang)?.[1];
    const title = [langName, genre, KINDS[kind]].filter(Boolean).join(' ');
    const [core, more] = meta.counts[kind];
    const everything = full.has(kind) ? null : el('button', {
        class: 'button', type: 'button',
        onclick: async event => {
            event.target.disabled = true;
            event.target.textContent = 'Loading…';
            try { await getEverything(kind); render(true); }
            catch { event.target.disabled = false; event.target.textContent = 'That failed. Try again'; }
        },
    }, `Include ${more.toLocaleString()} lesser-known ${KINDS[kind].toLowerCase()}`);

    return [title, genre ? back() : null, el('h1', {}, title), kindChips('browse', kind, params),
        el('div', { class: 'filters' },
            dropdown('genre', 'Genre', [['', 'All genres'], ...meta.genres.map(g => [g, g])]),
            dropdown('lang', 'Language', [['', 'All languages'], ...meta.languages]),
            dropdown('period', 'Year', ['', 'new', '2020', '2010', '2000', '1990', 'old'].map(p => [p, PERIODS[p]])),
            dropdown('sort', 'Sort by', Object.entries(SORTS).map(([key, [name]]) => [key, name]))),
        el('div', { class: 'count' }, el('p', { class: 'note' }, `${picked.length.toLocaleString()} ${picked.length === 1 ? 'title' : 'titles'}`), everything),
        genre === 'Romance' && lang === 'en'
            ? el('a', { class: 'joke', href: '#/collection/hehe' }, 'Nuvvu nannu kottavu ante idi click cheyyi 😂') : null,
        ...endlessGrid(picked.length, i => card(itemAt(data, picked[i], kind)))];
}

/* Marvel: rows like the Marvel page on Disney+, each with its own full page */

// A sideways-scrolling row, with arrows for people using a mouse.
function shelf(name, href, cards) {
    const strip = el('div', { class: 'strip' }, ...cards);
    const arrow = (label, sign, way) => el('button', {
        class: 'arrow', type: 'button', 'aria-label': `${name}: ${label}`,
        onclick: () => strip.scrollBy({ left: way * strip.clientWidth * .85, behavior: 'smooth' }),
    }, sign);
    return el('section', { class: 'shelf' },
        el('div', { class: 'shelf-head' }, el('h2', {}, name),
            href ? el('a', { href }, 'See all') : null, arrow('back', '‹', -1), arrow('forward', '›', 1)),
        strip);
}

async function marvelItems() {
    const known = new Map();
    const kinds = Object.keys(KINDS);
    const sets = await Promise.all(kinds.map(getKind));
    // Everything tagged as MCU, refreshed daily. Without it the page still works from marvel.js.
    const tagged = await load('marvel').catch(() => []);
    const wanted = new Set([...tagged, ...Marvel.all.map(m => +m.id.slice(2))]);
    sets.forEach((data, k) => data.id.forEach((id, i) => { if (wanted.has(id)) known.set(imdbId(id), itemAt(data, i, kinds[k])); }));
    const find = ({ id, title }) => known.get(id) || { id, t: title, y: 0, r: 0, v: 0, m: 0, g: 0, l: 0, k: 'movie' };
    const placed = new Set(Marvel.rows.find(row => row.key === 'multiverse-saga').items.map(m => m.id));
    const mcu = new Set([...tagged.map(imdbId), ...placed]);
    const newest = [...known.values()].filter(item => mcu.has(item.id))
        .sort((a, b) => b.y - a.y || !placed.has(b.id) - !placed.has(a.id) || [...placed].indexOf(b.id) - [...placed].indexOf(a.id)).slice(0, 15);
    return { find, newest };
}

async function marvelPage(set) {
    const { find, newest } = await marvelItems();
    const href = key => `#/collection/marvel/${key}`;
    const row = [...Marvel.rows, ...Marvel.characters].find(({ key }) => key === set);
    const cards = ({ items, numbered }) => items.map((entry, i) =>
        card(find(entry), [numbered && `No. ${i + 1}`, entry.note].filter(Boolean).join(' · ')));
    if (row) {
        const grid = el('div', { class: 'grid' }, ...cards(row));
        return [row.name, back(href('').slice(0, -1), '← Marvel'), el('h1', {}, row.name), grid];
    }
    const faces = Marvel.characters.map(({ key, name, items }) => {
        const poster = el('div', { class: 'poster' });
        IMDb.lazyPoster(poster, items[0].id);
        return el('a', { class: 'tile', href: href(key) }, poster, el('strong', {}, name));
    });
    const shelves = Marvel.rows.map(each => shelf(each.name, href(each.key), cards(each)));
    shelves.splice(4, 0, shelf('Character Collections', null, faces));
    return ['Marvel', back(), el('h1', {}, 'Marvel'),
        el('div', { class: 'chips' }, ...Marvel.rows.map(({ key, name }) => el('a', { href: href(key) }, name))),
        shelf('New from Marvel', null, newest.map(item => card(item))), ...shelves];
}

async function collectionPage(key, set) {
    if (key === 'marvel') return marvelPage(set);

    const [name, ids] = COLLECTIONS[key] || [];
    if (!name) return genresPage();
    const data = await getKind('movie');
    const items = ids.map(id => data.id.indexOf(id)).filter(i => i >= 0).map(i => itemAt(data, i, 'movie'));
    return [name, back(), el('h1', {}, name), ...itemsGrid(items)];
}

const plain = text => text.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
async function searchPage({ q = '' }) {
    q = q.trim();
    if (!q) return genresPage();
    const [live, ...sets] = await Promise.all([
        IMDb.search(q).catch(() => null),
        ...['movie', 'series'].map(async kind => [kind, await getKind(kind)]),
    ]);
    const local = new Map(), known = new Map(), needle = plain(q);
    const liveIds = new Set((live || []).map(item => item.id));
    for (const [kind, data] of sets) {
        for (let i = 0; i < data.id.length; i++) {
            const id = imdbId(data.id[i]);
            if (liveIds.has(id)) known.set(id, itemAt(data, i, kind));
            else if (needle && plain(data.t[i]).includes(needle)) local.set(id, itemAt(data, i, kind));
        }
    }
    // IMDb's own matches come first, filled in with our ratings where we have them.
    const first = (live || []).map(item => known.get(item.id) || item);
    const rest = [...local.values()].sort((a, b) => b.v - a.v);
    const items = [...first, ...rest];
    return [`Search: ${q}`, back(), el('h1', {}, `Results for “${q}”`),
        live ? null : el('p', { class: 'note' }, 'IMDb’s live search didn’t answer, so these come from the saved catalogue only.'),
        ...(items.length ? itemsGrid(items) : [el('p', { class: 'empty' }, 'Nothing found. Check the spelling, or try fewer words.')])];
}

async function forYouPage({ type }) {
    const kind = KINDS[type] ? type : 'movie';
    const head = ['For you', back(), el('h1', {}, 'Based on your likes')];
    if (!Object.keys(store.likes).length) {
        return [...head, el('p', { class: 'empty' }, 'Tap the heart on a few movies or series you love, and suggestions will show up here.')];
    }
    const found = await recommend(kind);
    return [...head, kindChips('for-you', kind),
        ...(found.length ? endlessGrid(found.length, i => card(found[i].item, found[i].why))
            : [el('p', { class: 'empty' }, 'What you liked is too new or obscure to match on. Like a few better-known titles too.')])];
}

function savedPage(title, items, hint) {
    return [title, back(), el('h1', {}, title),
        ...(items.length ? itemsGrid(items) : [el('p', { class: 'empty' }, hint)])];
}

function listsPage() {
    const form = el('form', {
        class: 'filters',
        onsubmit: event => {
            event.preventDefault();
            const name = event.target.elements.name.value.trim();
            if (name && createList(name)) render(true);
        },
    }, el('input', { name: 'name', placeholder: 'New list name', 'aria-label': 'New list name', maxlength: 60, required: true, autocomplete: 'off' }),
    el('button', { class: 'button' }, 'Create list'));
    const rows = store.lists.map(list => el('div', { class: 'listrow' },
        el('a', { href: `#/list/${list.id}` }, list.name + ' ', el('span', {}, String(Object.keys(list.items).length))),
        el('button', {
            class: 'button', type: 'button', 'aria-label': `Delete ${list.name}`,
            onclick: () => {
                if (!confirm(`Delete the list “${list.name}”?`)) return;
                change(s => { s.lists = s.lists.filter(other => other.id !== list.id); });
                render(true);
            },
        }, 'Delete')));
    return ['Lists', back(), el('h1', {}, 'Your lists'), form,
        ...(rows.length ? rows : [el('p', { class: 'empty' }, 'No lists yet. Create one here, or use the save button on any poster.')])];
}

/* ---------- Routing ---------- */

function pageFor(path, params) {
    const [name, arg, set] = path.split('/');
    switch (name) {
        case 'genres': return genresPage();
        case 'collection': return collectionPage(arg, set);
        case 'search': return searchPage(params);
        case 'for-you': return forYouPage(params);
        case 'shortlist': return savedPage('Shortlist', newestFirst(store.shortlist), 'Nothing shortlisted. Tap the bookmark at the top right of a poster to line it up for tonight.');
        case 'likes': return savedPage('Liked', newestFirst(store.likes), 'Nothing liked yet. Tap the heart on a poster.');
        case 'lists': return listsPage();
        case 'tickets': return ticketsPage();
        case 'list': {
            const list = store.lists.find(l => l.id === arg);
            if (!list) return listsPage();
            const page = savedPage(list.name, newestFirst(list.items), 'This list is empty. Use the save button at the bottom left of a poster.');
            page[1] = back('#/lists', '← Lists');
            return page;
        }
        default: return browsePage(params);
    }
}

function themeFor(path, params) {
    const [name, arg] = path.split('/');
    if (name === 'collection') return arg;
    return !name || name === 'browse' ? params.genre : 'cozy';
}

let turn = 0;
async function render(keepScroll = false) {
    const mine = ++turn, scroll = scrollY;
    const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
    const params = Object.fromEntries(new URLSearchParams(query));
    if (dialog.open) dialog.close();
    if (finaliseBox.open) finaliseBox.close();
    const waiting = setTimeout(() => {
        if (mine === turn) view.replaceChildren(el('p', { class: 'empty' }, 'Loading…'));
    }, 150);
    let page;
    try {
        meta ??= await load('meta');
        $('#updated').textContent = `Updated ${meta.updated}.`;
        page = await pageFor(path, params);
    } catch (error) {
        console.error(error);
        page = ['Movie Night', el('p', { class: 'empty' }, 'The movie catalogue didn’t load. Check your connection.'),
            el('button', { class: 'button', type: 'button', onclick: () => render() }, 'Try again')];
    }
    clearTimeout(waiting);
    if (mine !== turn) return;   // you've already moved on to another page
    const [title, ...content] = page;
    document.title = `${title} · Movie Night`;
    Themes.apply(themeFor(path, params));
    view.replaceChildren(...content.filter(Boolean));
    const section = { '': '#/', browse: '#/', collection: '#/genres', list: '#/lists' }[path.split('/')[0]] || `#/${path}`;
    for (const link of document.querySelectorAll('#nav a')) {
        if (link.getAttribute('href') === section) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    $('#search').elements.q.value = path === 'search' ? params.q || '' : '';
    refreshButtons();
    scrollTo(0, keepScroll ? scroll : 0);
}

$('#search').addEventListener('submit', event => {
    event.preventDefault();
    const q = event.target.elements.q.value.trim();
    if (q) location.hash = url('search', { q });
    document.activeElement.blur();
});
addEventListener('hashchange', () => render());
Themes.apply('cozy');
render();
