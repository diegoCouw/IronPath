import type { Category, Equipment, Execution, Level, Mechanic } from '../db/types'

/**
 * Kenmerken in compacte vorm: categorieën;materiaal;moeilijkheid;compound|isolatie;uitvoering
 * U push, T pull, L legs, F full body, C calisthenics
 */
const CATS: Record<string, Category> = { U: 'push', T: 'pull', L: 'legs', F: 'fullbody', C: 'cali' }
const EQ: Record<string, Equipment> = { ma: 'machine', ca: 'cable', db: 'dumbbell', bb: 'barbell', sm: 'smith', kb: 'kettlebell', bw: 'bodyweight', bd: 'band', pb: 'pullupbar', dp: 'dipstation', no: 'none', bk: 'bench', ov: 'other' }
const EX: Record<string, Execution> = { t: 'bilateral', e: 'unilateral', a: 'alternating', s: 'static' }
export interface Meta { categories: Category[]; equipment: Equipment[]; level: Level; mechanic: Mechanic; execution: Execution }
export function decodeMeta(m: string): Meta {
  const [c, e, l, k, x] = m.split(';')
  return { categories: [...c].map((y) => CATS[y]), equipment: e.split(',').map((y) => EQ[y]), level: Number(l) as Level, mechanic: k === 'c' ? 'compound' : 'isolation', execution: EX[x] }
}

/** Spiergroepen zoals ze in de filters staan; detailspieren vallen onder een groep. */
export const MUSCLE_GROUPS: [string, string[]][] = [
  ['Borst', ['Borst']], ['Rug', ['Rug', 'Trapezius', 'Onderrug']], ['Schouders', ['Schouders']], ['Biceps', ['Biceps']], ['Triceps', ['Triceps']],
  ['Buik en core', ['Core']], ['Quadriceps', ['Quadriceps']], ['Hamstrings', ['Hamstrings']], ['Billen en heupen', ['Billen', 'Heupen']], ['Kuiten', ['Kuiten']],
  ['Onderarmen', ['Onderarmen']], ['Functioneel en stabiliteit', ['Functioneel']],
]
export const CATEGORY_NAMES: Record<Category, string> = { push: 'Push', pull: 'Pull', legs: 'Legs', fullbody: 'Full Body', cali: 'Calisthenics', mix: 'Gemengd' }
/** Categorieën waar een oefening bij kan horen ('mix' bestaat enkel voor eigen trainingen) */
export const EXERCISE_CATEGORIES: Category[] = ['push', 'pull', 'legs', 'fullbody', 'cali']
export const EQUIPMENT_NAMES: Record<Equipment, string> = {
  machine: 'Fitnessmachine', cable: 'Kabelmachine', dumbbell: 'Dumbbells', barbell: 'Barbell', smith: 'Smith machine', kettlebell: 'Kettlebell', bodyweight: 'Lichaamsgewicht',
  band: 'Weerstandsband', pullupbar: 'Optrekstang', dipstation: 'Dipstation', bench: 'Bank of box', other: 'Ander materiaal', none: 'Geen materiaal',
}
export const LEVEL_NAMES: Record<Level, string> = { 1: 'Beginner', 2: 'Gemiddeld', 3: 'Gevorderd' }
export const MECHANIC_NAMES: Record<Mechanic, string> = { compound: 'Compound', isolation: 'Isolatie' }
export const EXECUTION_NAMES: Record<Execution, string> = { bilateral: 'Beide kanten samen', unilateral: 'Eén kant per keer', alternating: 'Afwisselend links en rechts', static: 'Statisch vasthouden' }

/** Kenmerken en extra uitleg van de oorspronkelijke 70 oefeningen */
export const BASE_META: Record<string, [meta: string, about: string]> = {
  'bench-press': ['UF;bb,bk;2;c;t', 'De bekendste krachtoefening voor je bovenlichaam. Je borst doet het meeste werk, geholpen door triceps en voorste schouders. Zet ze vooraan in je training, als je nog fris bent.'],
  'db-shoulder-press': ['UF;db,bk;2;c;t', 'Met dumbbells volgt elke arm zijn eigen baan. Dat is aangenaam voor je schouders en werkt verschillen tussen links en rechts weg.'],
  'incline-db-press': ['UF;db,bk;2;c;t', 'De schuine bank verlegt het accent naar je bovenborst. Dumbbells geven je onderaan meer rek dan een stang.'],
  'cable-fly': ['U;ca;2;i;t', 'De kabels houden je borst in de hele beweging onder spanning. Goed na je zware drukoefeningen.'],
  'lateral-raise': ['UF;db;1;i;t', 'Dé oefening voor bredere schouders. Een licht gewicht met goede controle levert meer op dan zwaar zwaaien.'],
  'triceps-pushdown': ['UF;ca;1;i;t', 'Eenvoudige isolatie voor je triceps. Met het touw kan je onderaan verder uitstrekken dan met een stang.'],
  'overhead-press': ['UF;bb;2;c;t', 'Basisoefening voor sterke schouders. Omdat je staat, werken je buik en billen mee om je stabiel te houden.'],
  'incline-barbell-press': ['U;bb,bk;2;c;t', 'Zware oefening voor je bovenborst. Reken op minder gewicht dan bij de vlakke bench press.'],
  dips: ['UC;dp,bw;2;c;t', 'Dips trainen borst en triceps met je eigen lichaamsgewicht. Voorover leunen legt de nadruk op je borst, rechtop blijven op je triceps.'],
  'cable-lateral-raise': ['U;ca;2;i;e', 'Dankzij de kabel voel je ook onderaan spanning, waar een dumbbell bijna niets weegt. Noteer de herhalingen per kant.'],
  'pec-deck': ['U;ma;1;i;t', 'Het toestel houdt de beweging op haar plaats, zodat je je volledig op je borst kan richten.'],
  'overhead-triceps': ['UF;ca;2;i;t', 'Met je armen boven je hoofd staat de lange kop van je triceps op rek. Dat vult de pushdown goed aan.'],
  'close-grip-bench': ['U;bb,bk;2;c;t', 'Smaller vastnemen verschuift het werk van je borst naar je triceps. Je kan hier zwaarder trainen dan met isolatieoefeningen.'],
  'machine-chest-press': ['UF;ma;1;c;t', 'Veilig en makkelijk in te stellen. Handig om zonder spotter tot dicht bij je maximum te gaan.'],
  'arnold-press': ['U;db,bk;2;c;t', 'Door de draai werkt je voorste schouder langer mee. Neem minder gewicht dan bij de gewone shoulder press.'],
  'low-cable-fly': ['U;ca;2;i;t', 'De opwaartse beweging richt zich op je bovenborst, een plek die bij vlak drukken vaak achterblijft.'],
  'machine-lateral-raise': ['U;ma;1;i;t', 'Het toestel geeft in de hele beweging gelijke weerstand en maakt zwaaien bijna onmogelijk.'],
  skullcrusher: ['U;bb,bk;2;i;t', 'Klassieker voor je triceps. De EZ-bar is vriendelijker voor je polsen dan een rechte stang.'],
  'pull-up': ['TC;pb,bw;3;c;t', 'De maatstaf voor trekkracht met je eigen lichaamsgewicht. Je brede rugspier doet het werk, geholpen door je biceps.'],
  'chest-supported-row': ['T;db,bk;1;c;t', 'De bank neemt je onderrug uit het spel, zodat enkel je bovenrug de beperkende factor is.'],
  'straight-arm-pulldown': ['T;ca;1;i;t', 'Een van de weinige oefeningen die je brede rugspier isoleren zonder hulp van je biceps. Ook goed als activatie voor pull-ups.'],
  'face-pull': ['TF;ca;1;c;t', 'Traint je achterste schouders en de spieren rond je schouderblad. Een vaste waarde voor gezonde schouders naast veel drukwerk.'],
  'barbell-curl': ['TF;bb;1;i;t', 'Met een stang kan je je biceps het zwaarst belasten. Houd het strikt: zodra je zwaait, neemt je rug over.'],
  'hanging-leg-raise': ['TFC;pb,bw;2;i;t', 'Hangend je benen heffen traint je buik en je greep. Pas als je je bekken optrekt, werken je buikspieren volledig mee.'],
  deadlift: ['TF;bb;3;c;t', 'Een van de meest complete krachtoefeningen: benen, billen, rug en greep werken samen. Techniek gaat hier altijd voor op gewicht.'],
  'one-arm-row': ['TF;db,bk;1;c;e', 'Eén kant per keer geeft een grotere beweging en laat je volledig op je rug letten. Noteer de herhalingen per kant.'],
  'lat-pulldown': ['TF;ca,ma;1;c;t', 'De ideale oefening om een brede rug op te bouwen en om naar pull-ups toe te werken, omdat je het gewicht zelf kiest.'],
  'cable-row': ['TF;ca;1;c;t', 'Horizontaal trekken voor het midden van je rug. Belangrijk als tegengewicht voor drukoefeningen en voor je houding.'],
  'hammer-curl': ['TF;db;1;i;t', 'De neutrale greep traint ook de spier onder je biceps en je onderarmen, wat je arm dikker maakt.'],
  'cable-crunch': ['TF;ca;1;i;t', 'Buikspieren trainen met instelbaar gewicht, zodat je net als bij andere spieren stap voor stap zwaarder kan gaan.'],
  't-bar-row': ['T;bb,ma;2;c;t', 'Zware roeibeweging met een vaste baan aan één kant. Traint vooral de dikte van je bovenrug.'],
  'close-pulldown': ['T;ca,ma;1;c;t', 'De smalle, neutrale greep geeft een lange beweging en is vaak het vriendelijkst voor schouders en ellebogen.'],
  'reverse-pec-deck': ['T;ma;1;i;t', 'Gericht op je achterste schouders. Het kussen voor je borst voorkomt dat je met je rug meehelpt.'],
  'incline-curl': ['T;db,bk;2;i;t', 'Doordat je armen achter je lichaam hangen, start je biceps op volle rek. Dat maakt lichte gewichten verrassend zwaar.'],
  'preacher-curl': ['T;bb,ma,bk;1;i;t', 'Het kussen houdt je bovenarmen stil, zodat valsspelen niet lukt. Vooral de onderste helft is zwaar.'],
  shrug: ['T;db;1;i;t', 'Rechtstreeks werk voor je trapezius, de spier tussen nek en schouders. Kort vasthouden bovenaan telt meer dan extra gewicht.'],
  squat: ['LF;bb;3;c;t', 'De basis van elke beentraining. Quadriceps, billen en core werken samen en je kan jarenlang progressie maken.'],
  'leg-press': ['LF;ma;1;c;t', 'Zwaar trainen voor je benen zonder belasting op je rug. Goed na squats of als alternatief.'],
  'leg-extension': ['L;ma;1;i;t', 'De enige oefening die je quadriceps volledig isoleert. Geschikt als opwarming of als afwerking.'],
  'lying-leg-curl': ['LF;ma;1;i;t', 'Isoleert je hamstrings door je knie te buigen. Vult heupoefeningen zoals de Romanian deadlift goed aan.'],
  'standing-calf-raise': ['LF;ma;1;i;t', 'Met gestrekte knieën train je de grote kuitspier. Volledige beweging en geduld werken hier beter dan zwaar veren.'],
  plank: ['LFC;no,bw;1;i;s', 'Statische oefening die je romp leert recht blijven onder spanning. Dat helpt je bij squats, deadlifts en push-ups.'],
  'romanian-deadlift': ['LF;bb;2;c;t', 'Traint hamstrings en billen op rek. Je start staand en gaat maar zo diep als je lenigheid toelaat.'],
  'hip-thrust': ['LF;bb,bk;2;c;t', 'Belast je billen het zwaarst in gestrekte stand, waar squats net licht worden. Veel gewicht mogelijk met weinig druk op je rug.'],
  'seated-leg-curl': ['LF;ma;1;i;t', 'Zittend staan je hamstrings op rek terwijl je ze traint, wat een sterke prikkel voor groei geeft.'],
  'hip-abduction': ['L;ma;1;i;t', 'Traint de zijkant van je heupen, die je knieën en bekken stabiel houden bij squats en lopen.'],
  'seated-calf-raise': ['LF;ma;1;i;t', 'Met gebogen knieën werkt vooral de diepe kuitspier. Combineer ze met staande kuitheffingen.'],
  'ab-wheel': ['LFC;ov,bw;3;c;t', 'Je buik voorkomt dat je rug hol trekt terwijl je uitrolt. Een van de zwaarste core-oefeningen zonder toestel.'],
  'hack-squat': ['L;ma;2;c;t', 'Diepe kniebuiging met steun voor je rug. Je quadriceps doen bijna al het werk.'],
  'bulgarian-split-squat': ['LFC;db,bk,bw;2;c;e', 'Eén been draagt het meeste gewicht, dus je traint zwaar met weinig kilo’s. Ook sterk voor balans en heupen.'],
  'back-extension': ['L;ma,bw;1;i;t', 'Versterkt je onderrug en billen op een rustige manier. Goede basis voor zwaardere deadlifts.'],
  'hip-adduction': ['L;ma;1;i;t', 'Traint je binnenbenen, die bij diepe squats en zijwaartse bewegingen veel werk leveren.'],
  'leg-press-calf': ['L;ma;1;i;t', 'Kuiten zwaar trainen zonder gewicht op je schouders. Handig meteen na de gewone leg press.'],
  'dead-bug': ['LFC;no,bw;1;c;a', 'Je leert je romp stil houden terwijl armen en benen bewegen. Rustig maar doeltreffend, ook bij een gevoelige rug.'],
  'db-bench-press': ['UF;db,bk;2;c;t', 'Zoals de bench press, maar met meer rek onderaan en meer werk voor de stabiliteit van je schouders.'],
  'db-walking-lunge': ['LF;db;2;c;a', 'Traint elk been apart en vraagt balans bij elke stap. Je hartslag gaat er ook flink van omhoog.'],
  'push-up': ['UFC;no,bw;1;c;t', 'De basis van drukken met je eigen lichaamsgewicht. Door je handen of voeten te verplaatsen maak je hem lichter of zwaarder.'],
  'bodyweight-squat': ['LFC;no,bw;1;c;t', 'Leert je de squatbeweging en bouwt uithouding op in je benen. Ook ideaal als opwarming.'],
  'pike-push-up': ['UC;no,bw;2;c;t', 'De stap tussen push-up en handstand push-up: hoe hoger je heupen, hoe meer je schouders werken.'],
  'glute-bridge': ['LFC;no,bw;1;i;t', 'Eenvoudige oefening om je billen te leren gebruiken. Goed als opwarming voor squats en deadlifts.'],
  'inverted-row': ['TFC;ov,sm,bw;1;c;t', 'Omgekeerde push-up voor je rug. Je past de zwaarte aan door de stang hoger of lager te hangen.'],
  'reverse-lunge': ['LFC;no,bw,db;1;c;a', 'Naar achter stappen is vriendelijker voor je knieën dan naar voren. Noteer de herhalingen per been.'],
  superman: ['LC;no,bw;1;i;t', 'Traint je hele achterkant zonder materiaal. Goed tegengewicht voor veel zitten.'],
  'single-leg-calf-raise': ['LC;bw,bk;2;i;e', 'Op één been draagt je kuit je volledige gewicht. Zo heb je geen toestel nodig om zwaar te trainen.'],
  'chin-up': ['TC;pb,bw;2;c;t', 'Door de onderhandse greep helpen je biceps harder mee, waardoor chin-ups meestal iets makkelijker zijn dan pull-ups.'],
  'decline-push-up': ['UC;bk,bw;2;c;t', 'Met je voeten hoger komt er meer lichaamsgewicht op je armen en verschuift het werk naar je bovenborst.'],
  'step-up': ['LFC;bk,bw,db;1;c;e', 'Functionele beenoefening die lijkt op traplopen. De hoogte van de box bepaalt hoe zwaar het wordt.'],
  'hamstring-walkout': ['LC;no,bw;2;c;a', 'Hamstrings trainen zonder toestel. Hoe verder je wandelt, hoe harder ze moeten werken om je heupen hoog te houden.'],
  'hollow-hold': ['C;no,bw;2;i;s', 'De basishouding uit het turnen. Wie ze beheerst, voert pull-ups, handstands en leg raises strakker uit.'],
  'mountain-climber': ['FC;no,bw;1;c;a', 'Combineert een plank met een looppas. Goed om je core te trainen en tegelijk je hartslag te verhogen.'],
}
