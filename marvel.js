// The rows of the Marvel page, laid out like the Marvel page on Disney+.
// Only the ORDER lives here; ratings, runtimes and posters come from IMDb like everywhere else.
// Timeline order: Wikipedia's "Marvel Cinematic Universe timeline", which follows Marvel's official
// timeline book, then Disney+. Loki, What If...? and Werewolf by Night sit outside it, so they go
// where viewing guides put them.
const Marvel = (() => {
    const T = Object.fromEntries(`
im1 0371746 Iron Man|hulk 0800080 The Incredible Hulk|im2 1228705 Iron Man 2|thor1 0800369 Thor
cap1 0458339 Captain America: The First Avenger|av1 0848228 The Avengers|im3 1300854 Iron Man 3
thor2 1981115 Thor: The Dark World|cap2 1843866 Captain America: The Winter Soldier
gg1 2015381 Guardians of the Galaxy|av2 2395427 Avengers: Age of Ultron|ant1 0478970 Ant-Man
cap3 3498820 Captain America: Civil War|ds1 1211837 Doctor Strange|gg2 3896198 Guardians of the Galaxy Vol. 2
sm1 2250912 Spider-Man: Homecoming|thor3 3501632 Thor: Ragnarok|bp1 1825683 Black Panther
av3 4154756 Avengers: Infinity War|ant2 5095030 Ant-Man and the Wasp|cm 4154664 Captain Marvel
av4 4154796 Avengers: Endgame|sm2 6320628 Spider-Man: Far From Home|bw 3480822 Black Widow
shang 9376612 Shang-Chi and the Legend of the Ten Rings|eternals 9032400 Eternals|sm3 10872600 Spider-Man: No Way Home
ds2 9419884 Doctor Strange in the Multiverse of Madness|thor4 10648342 Thor: Love and Thunder
bp2 9114286 Black Panther: Wakanda Forever|ant3 10954600 Ant-Man and the Wasp: Quantumania
gg3 6791350 Guardians of the Galaxy Vol. 3|marvels 10676048 The Marvels|dpw 6263850 Deadpool & Wolverine
cap4 14513804 Captain America: Brave New World|tb 20969586 Thunderbolts*|ff 10676052 The Fantastic Four: First Steps
sm4 22084616 Spider-Man: Brand New Day|av5 21357150 Avengers: Doomsday
wanda 9140560 WandaVision|falcon 9208876 The Falcon and the Winter Soldier|loki 9140554 Loki|whatif 10168312 What If...?
hawkeye 10160804 Hawkeye|moon 10234724 Moon Knight|ms 10857164 Ms. Marvel|shehulk 10857160 She-Hulk: Attorney at Law
groot 13623148 I Am Groot|si 13157618 Secret Invasion|echo 13966962 Echo|agatha 15571732 Agatha All Along
yfn 16027074 Your Friendly Neighborhood Spider-Man|ddba 18923754 Daredevil: Born Again|ironheart 13623126 Ironheart
eyes 13968252 Eyes of Wakanda|zombies 16027014 Marvel Zombies|wonder 21066182 Wonder Man|vq 23112594 VisionQuest
wolf 15318872 Werewolf by Night|holiday 13623136 The Guardians of the Galaxy Holiday Special|olk 36042156 The Punisher: One Last Kill
osCarter 3067038 Agent Carter (One-Shot)|osHammer 2011109 A Funny Thing Happened on the Way to Thor's Hammer
osConsult 2011118 The Consultant|os47 2247732 Item 47|osKing 3438640 All Hail the King
shield 2364582 Agents of S.H.I.E.L.D.|carter 3475734 Agent Carter|inhumans 4154858 Inhumans|dd 3322312 Daredevil
jj 2357547 Jessica Jones|lc 3322314 Luke Cage|fist 3322310 Iron Fist|def 4230076 The Defenders|pun 5675620 The Punisher
runaways 1236246 Runaways|cloak 5614844 Cloak & Dagger|helstrom 10266874 Helstrom
x1 0120903 X-Men|x2 0290334 X2|x3 0376994 X-Men: The Last Stand|xo 0458525 X-Men Origins: Wolverine
xfc 1270798 X-Men: First Class|xw 1430132 The Wolverine|xdofp 1877832 X-Men: Days of Future Past|dp1 1431045 Deadpool
xa 3385516 X-Men: Apocalypse|logan 3315342 Logan|dp2 5463162 Deadpool 2|xdp 6565702 Dark Phoenix|nm 4682266 The New Mutants
x97 16026746 X-Men '97|xtas 0103584 X-Men: The Animated Series|xevo 0247827 X-Men: Evolution|watx 0772145 Wolverine and the X-Men
legion 5114356 Legion|gifted 4396630 The Gifted
rs1 0145487 Spider-Man|rs2 0316654 Spider-Man 2|rs3 0413300 Spider-Man 3|as1 0948470 The Amazing Spider-Man
as2 1872181 The Amazing Spider-Man 2|sv1 4633694 Spider-Man: Into the Spider-Verse|sv2 9362722 Spider-Man: Across the Spider-Verse
ven1 1270797 Venom|ven2 7097896 Venom: Let There Be Carnage|ven3 16366836 Venom: The Last Dance|morb 5108870 Morbius
web 11057302 Madame Web|kraven 8790086 Kraven the Hunter|stas 0112175 Spider-Man: The Animated Series
spec 0976192 The Spectacular Spider-Man|ult 1722512 Ultimate Spider-Man|noir 30460310 Spider-Noir
bl1 0120611 Blade|bl2 0187738 Blade II|bl3 0359013 Blade: Trinity|hulk03 0286716 Hulk|dd03 0287978 Daredevil
elektra 0357277 Elektra|pun04 0330793 The Punisher|pwz 0450314 Punisher: War Zone|ff05 0120667 Fantastic Four
ff07 0486576 Fantastic Four: Rise of the Silver Surfer|ff15 1502712 Fantastic Four|gr1 0259324 Ghost Rider
gr2 1071875 Ghost Rider: Spirit of Vengeance
emh 1626038 The Avengers: Earth's Mightiest Heroes|aa 2455546 Avengers Assemble|smash 2455514 Hulk and the Agents of S.M.A.S.H.
ggtv 4176370 Guardians of the Galaxy|moongirl 8041658 Moon Girl and Devil Dinosaur
`.trim().split(/[|\n]/).map(line => {
        const [, key, id, title] = line.match(/^(\S+) (\d+) (.+)$/);
        return [key, { id: 'tt' + id, title }];
    }));

    // "loki:Season 2" is Loki with a note under it.
    const list = keys => keys.trim().split(/\s*,\s*/).map(entry => {
        const [key, note] = entry.split(':');
        if (!T[key]) throw new Error(`Unknown Marvel title: ${key}`);
        return { ...T[key], note };
    });

    const phases = [
        ['phase-one', 'Phase One', 'im1, hulk, im2, thor1, cap1, av1'],
        ['phase-two', 'Phase Two', 'im3, thor2, cap2, gg1, av2, ant1'],
        ['phase-three', 'Phase Three', 'cap3, ds1, gg2, sm1, thor3, bp1, av3, ant2, cm, av4, sm2'],
        ['phase-four', 'Phase Four', 'wanda, falcon, loki:Season 1, bw, whatif:Season 1, shang, eternals, hawkeye, sm3, moon, ds2, ms, thor4, groot:Season 1, shehulk, wolf, bp2, holiday'],
        ['phase-five', 'Phase Five', 'ant3, gg3, si, groot:Season 2, loki:Season 2, marvels, whatif:Season 2, echo, dpw, agatha, whatif:Season 3, yfn:Season 1, cap4, ddba:Season 1, tb, ironheart'],
        ['phase-six', 'Phase Six', 'ff, eyes, zombies, wonder, ddba:Season 2, olk, sm4, vq, av5'],
    ].map(([key, name, keys]) => ({ key, name, items: list(keys) }));

    const timeline = list(`eyes, cap1, osCarter, ff, cm, im1, im2, hulk, osHammer, thor1, osConsult, av1, os47, thor2, im3,
        osKing, cap2, gg1, gg2, groot, dd:Season 1, jj:Season 1, av2, ant1, dd:Season 2, lc:Season 1, fist:Season 1, def,
        cap3, yfn, bw, bp1, sm1, pun:Season 1, ds1, jj:Season 2, lc:Season 2, fist:Season 2, dd:Season 3, thor3,
        pun:Season 2, jj:Season 3, ant2, av3, av4, loki:Season 1, whatif:Season 1, zombies, wanda, dpw, shang, falcon, sm2,
        eternals, sm3, ds2, hawkeye, moon, bp2, echo, shehulk, ms, thor4, wolf, ironheart, holiday, wonder, ant3, gg3, si,
        marvels, loki:Season 2, whatif:Season 2, agatha, whatif:Season 3, ddba:Season 1, cap4, tb, ddba:Season 2, olk, sm4, vq, av5`);
    const movies = new Set(list(`im1, hulk, im2, thor1, cap1, av1, im3, thor2, cap2, gg1, av2, ant1, cap3, ds1, gg2, sm1, thor3, bp1, av3,
        ant2, cm, av4, sm2, bw, shang, eternals, sm3, ds2, thor4, bp2, ant3, gg3, marvels, dpw, cap4, tb, ff, sm4, av5`).map(m => m.id));

    const rows = [
        { key: 'timeline', name: 'MCU Complete Timeline', numbered: true, items: timeline },
        { key: 'movie-timeline', name: 'MCU Movie Timeline', numbered: true, items: timeline.filter(m => movies.has(m.id)) },
        { key: 'infinity-saga', name: 'The Infinity Saga', numbered: true, items: phases.slice(0, 3).flatMap(p => p.items) },
        { key: 'multiverse-saga', name: 'The Multiverse Saga', numbered: true, items: phases.slice(3).flatMap(p => p.items) },
        ...phases,
        { key: 'avengers', name: 'Marvel’s Avengers', items: list('av1, av2, av3, av4, av5') },
        { key: 'spider-verse', name: 'Spider-Verse', items: list('sm1, sm2, sm3, sm4, sv1, sv2, rs1, rs2, rs3, as1, as2, ven1, ven2, ven3, morb, web, kraven, noir, yfn, spec, ult, stas') },
        { key: 'mutant-legacy', name: 'Mutant Legacy', items: list('dpw, x97, x1, x2, x3, xo, xfc, xw, xdofp, dp1, xa, logan, dp2, xdp, nm, legion, gifted, xtas, xevo, watx') },
        { key: 'defenders', name: 'The Defenders Saga', items: list('dd, jj, lc, fist, def, pun, ddba, olk') },
        { key: 'television', name: 'Marvel Television', items: list('shield, carter, inhumans, runaways, cloak, helstrom') },
        { key: 'animation', name: 'Marvel Animation', items: list('x97, yfn, whatif, zombies, eyes, groot, moongirl, sv1, sv2, emh, aa, ggtv, smash, spec, ult, xtas, xevo, watx, stas') },
        { key: 'one-shots', name: 'Marvel One-Shots', items: list('osConsult, osHammer, os47, osCarter, osKing') },
        { key: 'before-mcu', name: 'Before and Beyond the MCU', items: list('bl1, bl2, bl3, hulk03, dd03, elektra, pun04, pwz, ff05, ff07, ff15, gr1, gr2') },
    ];
    const characters = [
        ['iron-man', 'Iron Man', 'im1, im2, av1, im3, av2, cap3, sm1, av3, av4, ironheart'],
        ['captain-america', 'Captain America', 'cap1, av1, cap2, av2, cap3, av3, av4, falcon, cap4'],
        ['thor', 'Thor', 'thor1, av1, thor2, av2, thor3, av3, av4, thor4'],
        ['loki', 'Loki', 'thor1, av1, thor2, thor3, av3, loki'],
        ['hulk', 'Hulk', 'hulk, av1, av2, thor3, av3, av4, shehulk, hulk03'],
        ['black-widow', 'Black Widow', 'im2, av1, cap2, av2, cap3, av3, av4, bw'],
        ['guardians', 'Guardians of the Galaxy', 'gg1, gg2, groot, av3, av4, holiday, gg3'],
        ['scarlet-witch', 'Scarlet Witch & Vision', 'av2, cap3, av3, av4, wanda, ds2, agatha, vq'],
        ['black-panther', 'Black Panther', 'cap3, bp1, av3, bp2, eyes'],
        ['doctor-strange', 'Doctor Strange', 'ds1, thor3, av3, av4, sm3, ds2'],
        ['ant-man', 'Ant-Man', 'ant1, cap3, ant2, av4, ant3'],
        ['spider-man', 'Spider-Man', 'cap3, sm1, av3, av4, sm2, sm3, sm4'],
        ['wolverine', 'Wolverine', 'x1, x2, x3, xo, xw, xdofp, logan, dpw'],
        ['deadpool', 'Deadpool', 'dp1, dp2, dpw'],
        ['daredevil', 'Daredevil', 'dd, def, ddba, dd03'],
    ].map(([key, name, keys]) => ({ key, name, items: list(keys) }));
    return { rows, characters, all: Object.values(T) };
})();
