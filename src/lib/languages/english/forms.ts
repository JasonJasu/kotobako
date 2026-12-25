// Wiktionary has an entry of its own for nearly every English form, however rare: "went" is also an old word for a path.
// These rules tell whether someone looking up a form means the form or the word it comes from.
const list = (words: string) => new Set(words.trim().split(/\s+/));

// Irregular forms that mean their base word
const IRREGULAR = list(`
am is are was were been has had did done went gone came became overcame made said got gotten heard found ran saw seen caught bought brought fought sought
thought felt taken took given gave sent built met sat paid sold spent written wrote known knew fallen fell blew blown ate eaten stuck led laid grew grown
flew flown spoke spoken taught frozen froze fed won worn wore begun began torn tore sang sung drove driven shook shaken rang rung drawn drew burnt beaten
drank thrown threw stole stolen rode ridden forgot forgotten forgave forgiven dug chosen chose bent clung swept swollen understood misunderstood forbidden forbade
undone hidden hid mistaken mistook lit risen arose arisen lent bred begotten sworn swore woven wove bitten withheld withdrawn withdrew slept kept wept crept
meant dealt dreamt leapt learnt spelt spilt spoilt knelt leant bled fled sped shone slid spun struck stung strung sunk sank swam swum swung wrung woke woken
trod trodden broke held stood told lost
mice men women gentlemen children teeth feet geese lice oxen
bigger biggest older oldest younger youngest higher highest longer longest shorter shortest faster fastest easier easiest earlier earliest harder hardest
stronger strongest greater greatest closer closest nearer nearest warmer weaker simpler fewer thinner sooner larger largest smaller smallest nicer newer`);
// Irregular forms better known for a meaning of their own; the base word is only mentioned
const BOTH = list("left broken born drunk shot hung better best worse worst less least lay rose ground wound bit bore dove bound lower latest later further");
// Words that only look like a form, or are one of a word nobody uses
const PLAIN = list("as his its during ms jones holmes feed weed reed greed seed speed breed need deed naked wicked sacred series species physics jeans trousers scissors ceiling inning");
// Regular forms with an everyday meaning of their own
const OWN = list(`
according including regarding concerning considering provided thanks means being others
building meeting feeling living evening morning wedding meaning beginning opening training understanding misunderstanding painting drawing warning 
parking housing boxing landing greeting setting ending clothing dressing seasoning heading lining offering timing packaging gathering crossing
shopping fishing cooking spelling handwriting surrounding outstanding upcoming missing willing
interesting interested boring bored exciting excited amazing amazed annoying annoyed charming fascinating fascinated surprising surprised embarrassing embarrassed
disappointing disappointed disgusting confusing confused depressing depressed exhausted relaxed satisfied dissatisfied worried frightened scared ashamed pleased
tired married unmarried divorced retired engaged advanced experienced sophisticated complicated related limited united crowded injured armed unarmed unchanged
accustomed acquainted addicted determined supposed used blessed gifted dedicated conceited aged
news goods clothes glasses pants shorts customs stairs woods manners politics economics mathematics ethics statistics graphics
tactics athletics electronics mechanics measles odds surroundings contents savings headquarters congratulations condolences fireworks humanities
remains eaves blues backwards`);

function isRegularForm(form: string, base: string): boolean {
  const noE = base.replace(/e$/, ""), withI = base.replace(/y$/, "i"), doubled = base + base.at(-1);
  return [
    `${base}s`, `${base}es`, `${withI}es`, `${base.replace(/fe?$/, "v")}es`,
    `${base}ed`, `${noE}ed`, `${withI}ed`, `${doubled}ed`,
    `${base}ing`, `${noE}ing`, `${doubled}ing`, `${base.replace(/ie$/, "y")}ing`,
  ].includes(form);
}

// "base": the word it comes from is meant. "both": its own meaning is, but the base is worth a mention. "own": nothing to say.
export const isIrregular = (form: string): boolean => IRREGULAR.has(form);
export function formMeans(form: string, base: string): "base" | "both" | "own" {
  if (PLAIN.has(form)) return "own";
  if (IRREGULAR.has(form)) return "base";
  if (BOTH.has(form)) return "both";
  if (!isRegularForm(form, base)) return "own"; // mostly dialect: "free" for three
  return OWN.has(form) ? "both" : "base";
}
