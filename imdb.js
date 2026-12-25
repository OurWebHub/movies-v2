// Live look-ups against IMDb's own autocomplete service: posters and search.
// It allows no cross-site fetch(), but does offer a script (JSONP) form, used here.
const IMDb = (() => {
    const link = id => `https://www.imdb.com/title/${id}/`;
    const resize = (url, width) => url.replace(/\._V1_.*(\.\w+)$/, `._V1_QL75_UX${width}_$1`);

    const pending = new Map();
    function suggest(term) {
        // The reply is a script calling imdb$<key>(...), and with spaces in the key that isn't
        // valid JavaScript. Dots are: "a.b.c" makes it call imdb$a.b.c(...). Only a word starting
        // with a digit can't follow a dot, so it joins the word before it ("toy story 3" -> toy.story3).
        const key = term.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').replace(/\.(?=\d)/g, '');
        if (!key) return Promise.resolve([]);
        if (pending.has(key)) return pending.get(key);
        const request = new Promise((resolve, reject) => {
            const [root, ...path] = ('imdb$' + key).split('.');
            const answerWith = fn => { window[root] = path.reduceRight((inner, name) => ({ [name]: inner }), fn); };
            const script = document.createElement('script');
            const finish = (settle, value) => {
                clearTimeout(timer);
                script.remove();
                pending.delete(key);
                // A late reply must still find a function to call.
                answerWith(() => {});
                settle(value);
            };
            const timer = setTimeout(() => finish(reject, new Error('IMDb timed out')), 12000);
            answerWith(reply => finish(resolve, reply.d || []));
            script.onerror = () => finish(reject, new Error('IMDb is unreachable'));
            script.src = `https://sg.media-imdb.com/suggests/${key[0]}/${key}.json`;
            document.head.append(script);
        });
        pending.set(key, request);
        return request;
    }

    // Poster addresses (not the pictures) are remembered, to avoid repeat look-ups.
    const CACHE = 'movies-v2-posters', LIMIT = 1500;
    let posters = new Map();
    try { posters = new Map(JSON.parse(localStorage.getItem(CACHE)) || []); } catch { /* start fresh */ }
    let saving;
    function remember(id, url) {
        posters.delete(id);
        posters.set(id, url);
        clearTimeout(saving);
        saving = setTimeout(() => {
            posters = new Map([...posters].slice(-LIMIT));
            try { localStorage.setItem(CACHE, JSON.stringify([...posters])); } catch { /* storage full */ }
        }, 1000);
    }

    let active = 0;
    const queue = [];
    function next() {
        while (active < 8 && queue.length) {
            const { id, resolve } = queue.shift();
            active++;
            suggest(id).then(found => {
                const url = found.find(item => item.id === id)?.i?.[0] || '';
                if (url) remember(id, url);
                resolve(url);
            }, () => resolve('')).finally(() => { active--; next(); });
        }
    }
    const poster = id => posters.has(id)
        ? Promise.resolve(posters.get(id))
        : new Promise(resolve => { queue.push({ id, resolve }); next(); });

    // Resolves to a loaded image, or null if IMDb has none or can't be reached.
    async function picture(id, width) {
        const url = await poster(id);
        if (!url) return null;
        return new Promise(resolve => {
            const image = new Image();
            image.alt = '';
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = resize(url, width);
        });
    }
    async function show(box) {
        const image = await picture(box.dataset.poster, 380);
        if (image) box.replaceChildren(image);
    }
    const watcher = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            watcher.unobserve(entry.target);
            show(entry.target);
        }
    }, { rootMargin: '300px' });
    function lazyPoster(box, id) {
        box.dataset.poster = id;
        watcher.observe(box);
    }

    const KINDS = {
        movie: 'movie', tvSeries: 'series', tvMiniSeries: 'mini', short: 'short', tvShort: 'short',
        tvMovie: 'tvmovie', tvSpecial: 'special', video: 'special',
    };
    async function search(term) {
        const found = await suggest(term);
        return found.filter(item => /^tt\d+$/.test(item.id) && KINDS[item.qid]).map(item => {
            if (item.i?.[0]) remember(item.id, item.i[0]);
            return { id: item.id, t: item.l, y: item.y || 0, k: KINDS[item.qid], r: 0, v: 0, m: 0, g: 0, l: 0 };
        });
    }

    return { link, search, lazyPoster, picture };
})();
