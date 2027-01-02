// A character of your own: what can be chosen, and how a choice is written down in a few characters, for this device and for
// the other players. No rendering and no page here, so it can be tested in Node. Each list only ever grows at its end: a look
// that was saved before keeps its meaning.
export const BODIES = [['average', 'Average'], ['slim', 'Slim'], ['athletic', 'Athletic'], ['big', 'Big'], ['curvy', 'Curvy'], ['petite', 'Petite'], ['teen', 'Teen'], ['kid', 'Kid']];
export const SEXES = [['male', 'Male'], ['female', 'Female']], HERS = new Set(['curvy', 'petite']); // HERS: the figures that only women have
export const FACES = [['bold', 'Bold'], ['soft', 'Soft']];
export const HAIR = [['swept', 'Swept back'], ['buzz', 'Buzz cut'], ['fringe', 'Textured crop'], ['curly', 'Curly afro'], ['bob', 'Bob'], ['long', 'Long wavy'], ['pony', 'Ponytail'], ['bun', 'Top bun'], ['bald', 'Bald'], ['scarf', 'Headscarf'], ['cap', 'Cap'],
  ['undercut', 'Undercut fade'], ['pompadour', 'Pompadour'], ['crew', 'Crew cut'], ['slick', 'Slick back'], ['curlyfade', 'Curly fade'], ['waves', 'Messy waves'], ['dreads', 'Dreadlocks'], ['pixie', 'Pixie cut'], ['braids', 'Braids'], ['bangs', 'Fringe / Bangs'], ['half', 'Half up'], ['lob', 'Shoulder lob'], ['beanie', 'Beanie'], ['bucket', 'Bucket hat'], ['bandana', 'Bandana'], ['plaits', 'Plaits & bows']];
// Who is offered which hair, in the order in which it is shown: men or women, and what is for everybody. Somebody saved with other hair keeps it until they choose again
// What only a girl among the children is offered, before all else, and what a grown-up wears in its place
export const GIRLS = { hair: ['plaits'], top: ['pinafore'], legs: ['leggings'], shoes: ['velcro'] }, GROWN_UP = { hair: 'long', top: 'tee', legs: 'yoga', shoes: 'sneakers' };
export const MIXED = ['cap', 'beanie', 'scarf', 'bald', 'bucket', 'bandana'], CUTS = [['swept', 'buzz', 'undercut', 'pompadour', 'fringe', 'crew', 'slick', 'curlyfade', 'waves', 'dreads'], ['bob', 'long', 'pony', 'bun', 'pixie', 'braids', 'bangs', 'curly', 'half', 'lob']];
export const hairIndex = id => HAIR.findIndex(h => h[0] === id), offers = (sex, id) => CUTS[sex].includes(id) || sex && GIRLS.hair.includes(id) || MIXED.includes(id);
export const TOPS = [['tee', 'T-shirt'], ['stripes', 'Striped tee'], ['polo', 'Polo shirt'], ['sleeves', 'Long sleeves'], ['hoodie', 'Hoodie'], ['batik', 'Modern batik'], ['jersey', 'Futsal jersey'], ['oversized', 'Oversized tee'], ['denim', 'Denim jacket'], ['windbreaker', 'Windbreaker'],
  ['flannel', 'Flannel shirt'], ['bomber', 'Bomber jacket'], ['graphic', 'Graphic tee'], ['vest', 'Utility vest'], ['henley', 'Henley shirt'], ['linen', 'Linen shirt'], ['sweatshirt', 'Sweatshirt'], ['floral', 'Floral shirt'], ['ziphoodie', 'Zip hoodie'], ['track', 'Track jacket'],
  ['blouse', 'Casual blouse'], ['cardigan', 'Cardigan'], ['ribbed', 'Ribbed top'], ['kimono', 'Kimono wrap'], ['peplum', 'Peplum top'], ['singlet', 'Singlet'], ['tank', 'Tank top'], ['crop', 'Crop top'], ['vneck', 'V-neck tee'], ['sleeveless', 'Sleeveless top'], ['pinafore', 'Pinafore dress']];
// The tops for men and those for women, in the order in which they are shown, and the two that women call something else
export const RACKS = [['tee', 'stripes', 'polo', 'sleeves', 'hoodie', 'batik', 'jersey', 'oversized', 'denim', 'windbreaker', 'flannel', 'bomber', 'graphic', 'vest', 'henley', 'linen', 'sweatshirt', 'floral', 'ziphoodie', 'track'],
  ['tee', 'stripes', 'polo', 'sleeves', 'hoodie', 'batik', 'jersey', 'oversized', 'denim', 'windbreaker', 'blouse', 'cardigan', 'ribbed', 'kimono', 'graphic', 'vest', 'peplum', 'bomber', 'floral', 'sweatshirt', 'singlet', 'tank', 'crop', 'vneck', 'sleeveless']];
const NOT_SMALL = new Set(['peplum', 'tank', 'sleeveless']); // nor for a child, whose shirt is cut in another way
export const HER_NAMES = { jersey: 'Sports jersey', floral: 'Floral blouse' }, GROWN = new Set(['singlet', 'crop']); // GROWN: not for a teen or a child
export const isGirl = look => !!look.sex && isChild(look);
export const rackOf = look => [...(isGirl(look) ? GIRLS.top : []), ...RACKS[look.sex].filter(id => !(GROWN.has(id) && ['teen', 'kid'].includes(idOf(look, 'body'))) && !(NOT_SMALL.has(id) && isChild(look)))];
export const topIndex = id => TOPS.findIndex(t => t[0] === id);
export const LEGS = [['jeans', 'Jeans'], ['trousers', 'Trousers'], ['track', 'Track pants'], ['shorts', 'Chino shorts'], ['cargo', 'Cargo pants'], ['joggers', 'Joggers'], ['cargoshorts', 'Cargo shorts'], ['cropped', 'Cropped pants'], ['linen', 'Linen pants'], ['board', 'Board shorts'],
  ['yoga', 'Yoga pants'], ['culottes', 'Culottes'], ['palazzo', 'Palazzo pants'], ['midi', 'Midi skirt'], ['bike', 'Bike shorts'], ['leggings', 'Short leggings']];
export const SHOES = [['sneakers', 'Sneakers'], ['running', 'Running shoes'], ['loafers', 'Loafers'], ['boots', 'Boots'], ['sandals', 'Sandals'], ['slipons', 'Slip-ons'], ['ankle', 'Ankle boots'], ['strappy', 'Strappy sandals'], ['flats', 'Ballet flats'], ['velcro', 'Strap trainers']];
// Who is offered which bottoms and shoes, in the order in which they are shown: men, women. Somebody saved with others keeps them until they choose again
export const FOR = { legs: [['jeans', 'trousers', 'track', 'cargo', 'joggers', 'shorts', 'cargoshorts', 'cropped', 'linen', 'board'], ['jeans', 'trousers', 'track', 'yoga', 'joggers', 'shorts', 'culottes', 'palazzo', 'midi', 'bike']],
  shoes: [['sneakers', 'running', 'loafers', 'boots', 'sandals', 'slipons'], ['sneakers', 'running', 'loafers', 'ankle', 'strappy', 'flats']] };
export const wornBy = (look, part) => [...FOR[part][look.sex], ...(isGirl(look) ? GIRLS[part] : [])];
// How the small pictures of the bottoms and the shoes lie: men, women and girls in two rows that are equally long
export const sheetOf = part => [[...FOR[part][0], ...GIRLS[part].map(() => null)], [...FOR[part][1], ...GIRLS[part]]];
const at = (part, id) => FIELDS[part].findIndex(c => c[0] === id);
// Nothing of a girl's own on anybody else
export const ofAge = look => { if (isGirl(look)) return look; const o = { ...look }; for (const part in GIRLS) if (GIRLS[part].includes(idOf(o, part))) o[part] = at(part, look.sex ? GROWN_UP[part] : { hair: 'swept', top: 'tee', legs: 'jeans', shoes: 'sneakers' }[part]); return o; };
// The nearest thing for the other one, when a player turns from male to female or back
const LIKE = { cargo: 'trousers', cargoshorts: 'shorts', cropped: 'culottes', linen: 'palazzo', board: 'bike', yoga: 'joggers', culottes: 'cropped', palazzo: 'linen', midi: 'shorts', bike: 'board', boots: 'ankle', sandals: 'strappy', slipons: 'flats', ankle: 'boots', strappy: 'sandals', flats: 'slipons' };
export function suited(look) { const o = ofAge(look); for (const part in FOR) { const id = idOf(o, part); if (!wornBy(o, part).includes(id)) o[part] = FIELDS[part].findIndex(c => c[0] === LIKE[id]); } return o; }
export const SKINS = [['Porcelain', '#f3d3bb'], ['Fair', '#e6b994'], ['Honey', '#d39d72'], ['Tan', '#bd8259'], ['Brown', '#ab704d'], ['Deep brown', '#7d4c33'], ['Dark', '#54321f']];
export const HAIRS = [['Black', '#15110f'], ['Dark brown', '#36231a'], ['Brown', '#5f3b24'], ['Copper', '#8f4522'], ['Blonde', '#c79a56'], ['Grey', '#8d8d8f'], ['Blue', '#26508f'], ['Pink', '#c4557f']];
export const CLOTH = [['Charcoal', '#34373d'], ['White', '#e9e7e1'], ['Red', '#b92c2e'], ['Orange', '#d9702a'], ['Yellow', '#e2b53a'], ['Green', '#2f7a4f'], ['Teal', '#1f7f86'], ['Blue', '#2f5fa8'], ['Navy', '#22304f'], ['Purple', '#69489a'], ['Pink', '#d9829f'], ['Sand', '#b9a17c']];
// Shoes come in brown too. Men's leather ones are that at first, and slip-ons navy; the others are white
export const SHOE_CLOTH = [...CLOTH, ['Brown', '#6b4128']], usualShoe = (shoe, sex) => sex ? 1 : ({ loafers: 12, boots: 12, sandals: 12, slipons: 8 })[shoe] ?? 1;
// In the order in which they are written down
const PARTS = [['body', BODIES], ['skin', SKINS], ['face', FACES], ['hair', HAIR], ['hairColour', HAIRS], ['wrapColour', CLOTH], ['top', TOPS], ['topColour', CLOTH], ['legs', LEGS], ['legsColour', CLOTH], ['shoeColour', SHOE_CLOTH], ['pack', [0, 1]], ['glasses', [0, 1]], ['sex', SEXES], ['beard', [0, 1]], ['shoes', SHOES]];
export const FIELDS = Object.fromEntries(PARTS), FIRST = { body: 0, skin: 2, face: 0, hair: 0, hairColour: 0, wrapColour: 11, top: 0, topColour: 6, legs: 0, legsColour: 8, shoeColour: 1, pack: 0, glasses: 0, sex: 0, beard: 0, shoes: 0 };
export const write = look => PARTS.map(([k]) => look[k]).join('.');
// Back from text, or null if it is no look. Something newer than this game knows becomes the usual choice.
export function read(text) { if (typeof text !== 'string' || !/^\d{1,2}(\.\d{1,2}){12,23}$/.test(text)) return null; const n = text.split('.').map(Number); const o = Object.fromEntries(PARTS.map(([k, list], i) => [k, n[i] < list.length ? n[i] : FIRST[k]])); if (HERS.has(idOf(o, 'body')) || n.length < 14 && o.face === 1) o.sex = 1; return o; } // one saved before there was a choice of male or female: by its figure and face
export const idOf = (look, part) => FIELDS[part][look[part]][0];
export const isChild = look => idOf(look, 'body') === 'kid'; // a boy or a girl, made from the son: no beard, no backpack, and one kind of face
export const WRAPPED = new Set(['scarf', 'cap', 'beanie', 'bucket', 'bandana']); // what is on the head has the colour of cloth
// The face and the hair that each starts with
export const SUITS = [{ face: 0, hair: 0, hairColour: 0 }, { face: 1, hair: at('hair', 'bun'), hairColour: 1 }];
// What a woman wears before anything was chosen: a navy T-shirt and charcoal yoga pants. Whoever has chosen something already keeps it
export const WOMAN = { skin: 1, topColour: 8, legs: at('legs', 'yoga'), legsColour: 0 };
export const unchosen = look => ['skin', 'top', ...Object.keys(WOMAN)].every(k => look[k] === FIRST[k]);
// What a girl starts with: dark brown plaits, a teal dress, navy leggings and white shoes
export const GIRL = { ...SUITS[1], hair: at('hair', 'plaits'), hairColour: 1, top: at('top', 'pinafore'), topColour: 6, legs: at('legs', 'leggings'), legsColour: 8, shoes: at('shoes', 'velcro'), shoeColour: 1 };
export const suitOf = (sex, child) => sex && child ? GIRL : SUITS[sex];
// Everything by chance, but male or female as asked, and the shirt and the trousers never in the same colour. rand: 0 to 1
export function surprise(rand = Math.random, sex = +(rand() < 0.5)) {
  const o = Object.fromEntries(PARTS.map(([k, list]) => [k, Math.min(list.length - 1, Math.floor(rand() * list.length))])); if (o.legsColour === o.topColour) o.legsColour = (o.topColour + 5) % CLOTH.length; if (rand() < 0.75) o.hairColour %= 4; o.sex = sex; o.face = SUITS[sex].face; if (!sex && HERS.has(idOf(o, 'body'))) o.body = 0; if (sex || isChild(o)) o.beard = 0; if (isChild(o)) o.pack = 0;
  const pick = (part, any) => { const id = any[Math.min(any.length - 1, Math.floor(rand() * any.length))]; o[part] = FIELDS[part].findIndex(c => c[0] === id); }; pick('hair', [...(isGirl(o) ? GIRLS.hair : []), ...CUTS[sex], ...MIXED].filter(id => sex || id !== 'scarf')); for (const part in FOR) pick(part, wornBy(o, part)); pick('top', rackOf(o)); return o;
}
// The small pictures of these are beside each other in man/samples.webp, and as women in samples-f.webp, in this order (tools/shoot-samples.mjs)
export const SAMPLE_COLUMNS = 8, SAMPLES = ['body', 'face', 'hair', 'top'].flatMap(part => FIELDS[part].map(([id], i) => [part, i, id]));
// Those of the bottoms and the shoes are in samples-legs.webp and samples-shoes.webp: as in FOR, the men's in the first row and the women's in the second
