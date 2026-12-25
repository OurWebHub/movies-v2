// Page themes: a cozy default, plus one per genre and collection.
// Each line: heading font (Google Fonts, fetched on first use) | light or dark | background gradient
//   | panel, lines, text, soft text, accent, text on accent | optional IMDb id of a poster to fade in behind
const Themes = (() => {
    const LIST = {
        cozy: 'Baloo 2|dark|2b1d18,4a2c1f,6b3f26|3f2a20,6e4c38,fdf0de,e6cfb9,ffc57a,33200f',
        Action: 'Russo One|dark|1f0d0a,57200f,8b3a18|3d190f,7d3a22,fff0e6,f5d3c2,ffb877,2a0f04',
        Adventure: 'Cabin Sketch|light|f7e9c6,ecd3a0,d9b57c|fdf5df,c9a566,3a2712,55391b,7a2e0c,fff6e0',
        Animation: 'Chewy|dark|3a2a6b,6f4590,96476e|4b377f,8a63ab,fff3fb,f3dcee,ffd97a,33200f',
        Biography: 'Libre Baskerville|dark|241c18,44352b,67513c|3a2d25,6f5a49,f8eee2,dfcfbd,ecc48f,2b1c0e',
        Comedy: 'Lilita One|light|fff3c4,ffdc85,ffbf7a|fffae6,e6b45a,40230a,5e3a12,96260f,fff8e6',
        Crime: 'Special Elite|dark|15130f,352a18,6b4a1c|2c2417,63502f,f6eee0,ddcdb0,ffd35c,241a04',
        Documentary: 'Bitter|dark|12211b,24443a,426657|20382f,4d7163,eef6ee,c9ddd0,c5e89a,13230b',
        Drama: 'Playfair Display|dark|1f1a2e,443356,76516b|362a47,6f5579,fbf0f5,e9d6e2,f8cf98,2e1a12',
        Family: 'Fredoka|light|fff0e2,ffd8bf,fbc6b0|fffaf5,e5ad92,432a2c,65433f,8a3410,fff6ec',
        Fantasy: 'Almendra|dark|180f36,41286f,7a4a9e|33205a,6a489a,f7f0ff,e2d4f5,ffdf8f,2a1c08',
        'Film-Noir': 'Limelight|dark|0f0f0f,2a2a2a,505050|262626,555555,f4f4f1,cfcfca,ece8da,161616',
        'Game-Show': 'Bungee|dark|0b1748,1d3fa0,2b66a6|17307c,3f66bb,f3f8ff,d9e6fb,ffe05c,241a00',
        History: 'Cinzel|dark|231509,50311a,7d5127|412814,83592f,fbeeda,ecd6b8,f8cd84,2c1a06',
        Horror: 'Creepster|dark|0a0707,2e0b0f,64141a|241013,5c242a,f6eae8,d6bdbd,ff8f86,1a0302',
        Music: 'Righteous|dark|0d2430,1d4a5c,874a43|1b4252,42707f,f3fafb,dbe6e8,ffc9a8,2b0f02',
        Musical: 'Limelight|dark|1a1f4f,4b3a85,8f4b78|383073,6d5aa6,fbf2ff,ecdcf3,ffd98a,2b1a08',
        Mystery: 'IM Fell English SC|dark|1a130c,3d2b17,75521f|332414,6d5030,faf0de,e6d3b3,ffd27a,281a05',
        News: 'Old Standard TT|dark|0d1a30,1c3560,3a5f96|1a2f55,43659a,f2f6fc,d3dff0,ffd98f,1c1604',
        'Reality-TV': 'Righteous|dark|0c2f3d,155f6e,226d6c|14505e,3d8288,effbfb,d2ebea,ffdb8a,20200a',
        Romance: 'Pacifico|light|fff0f1,fbd3da,f5b9c4|fffafa,e6a0ae,4a1a28,6e3342,9c1a40,fff2f4',
        'Sci-Fi': 'Orbitron|dark|050a1c,152255,43298a|152050,43509a,f1f5ff,dbe3fb,9deeff,00212a|tt0816692',
        Short: 'Kalam|dark|1f1b18,40362e,685747|372f28,6d5d4e,faf3ea,ddd0c1,ffcf94,2c1802',
        Sport: 'Graduate|dark|0d2e1a,1d5a34,356e3b|1b4c2d,427f51,f3fbf0,d2ead5,ffe770,1d2400',
        'Talk-Show': 'Righteous|dark|121a36,2b3b70,71507a|26325f,57659c,f5f4ff,dbdcf0,ffd58a,2a1a02',
        Thriller: 'Staatliches|dark|0e1318,26343f,4c616f|22303a,52687a,f0f5f8,ced9e1,ffd08a,241803',
        War: 'Black Ops One|dark|1c1e12,3b3f24,5e5a34|33361f,646745,f5f3e2,d9d7b9,ffcf7d,2a1a02',
        Western: 'Rye|dark|2b1220,6b2f33,904b34|51262d,96565a,fff0e4,f5d8ca,ffcf94,33150a',
        marvel: 'Bangers|dark|12153a,3a1a4a,93202c|2c1d4c,63437f,fbf5ff,ecdcef,ffdf6b,241a00|tt4154796',
        potter: 'Cinzel Decorative|dark|2a0c0f,6b1c20,5a3d15|4c171a,8c4239,fdf1dc,f3dcc4,ffd98a,2b1604|tt0241527',
    };
    LIST.hehe = LIST.Romance;

    const fetched = new Set(['Baloo 2']);
    let current;
    function apply(name) {
        if (!Object.hasOwn(LIST, name)) name = 'cozy';
        if (name === current) return;
        current = name;
        const [font, scheme, gradient, colours, poster] = LIST[name].split('|');
        if (!fetched.has(font)) {
            fetched.add(font);
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}&display=swap`;
            document.head.append(link);
        }
        const root = document.documentElement.style;
        const [from, to, corner] = gradient.split(',').map(c => '#' + c);
        root.colorScheme = scheme;
        root.setProperty('--bg', from);
        root.setProperty('--display', `"${font}"`);
        ['panel', 'line', 'text', 'muted', 'accent', 'on-accent'].forEach((key, i) =>
            root.setProperty(`--${key}`, '#' + colours.split(',')[i]));
        const scene = document.getElementById('scene');
        scene.style.background = `radial-gradient(90% 90% at 100% 0, ${corner}, transparent), linear-gradient(160deg, ${from}, ${to})`;
        scene.replaceChildren();
        if (poster) {
            IMDb.picture(poster, 900).then(image => { if (image && current === name) scene.replaceChildren(image); });
        }
        document.querySelector('meta[name=theme-color]').content = from;
    }
    return { apply, LIST };
})();
