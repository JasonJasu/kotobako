// Spanish grammar from A1 to B1. The levels are estimates.
import { grammarPoints } from "../grammar";

export const GRAMMAR = grammarPoints({
  1: `
el / la / los / las|the; every noun is masculine or feminine|el + masculine, la + feminine, los and las + plural|[El] libro es nuevo.=The book is new.|[Las] tiendas están cerradas.=The shops are closed.
un / una / unos / unas|a; an; some|un + masculine, una + feminine, unos and unas + plural|Tengo [un] perro.=I have a dog.|Es [una] buena idea.=It is a good idea.
ser …|to be: what someone or something is|soy, eres, es, somos, sois, son|[Soy] estudiante.=I am a student.|Ellos [son] de Chile.=They are from Chile.
estar …|to be: where something is, or how someone feels|estoy, estás, está, estamos, estáis, están|Madrid [está] en España.=Madrid is in Spain.|[Estoy] cansado.=I am tired.
tener …|to have; also for age, hunger and thirst|tengo, tienes, tiene, tenemos, tenéis, tienen|[Tengo] dos hermanos.=I have two brothers.|Ella [tiene] veinte años.=She is twenty years old.
-o, -as, -a (hablar)|the present, for verbs in -ar|yo -o, tú -as, él -a, nosotros -amos, vosotros -áis, ellos -an. The pronoun is mostly left out|[Hablo] un poco de español.=I speak a little Spanish.|¿[Trabajas] aquí?=Do you work here?
-o, -es, -e (comer, vivir)|the present, for verbs in -er and -ir|yo -o, tú -es, él -e, nosotros -emos or -imos, vosotros -éis or -ís, ellos -en|[Como] mucha fruta.=I eat a lot of fruit.|Ella [vive] en Sevilla.=She lives in Seville.
no …|not; no|no + verb|[No] entiendo.=I don't understand.|Hoy [no] trabajo.=I am not working today.
blanco / blanca (concordancia)|adjectives follow the noun|-o for masculine, -a for feminine, + -s for plural. Most come after the noun|La casa es [blanca].=The house is white.|Tengo zapatos [negros].=I have black shoes.
hay …|there is; there are|hay + noun, for one or for many|[Hay] un banco cerca.=There is a bank nearby.|No [hay] leche.=There is no milk.
mi / tu / su|my; your; his, her, their|mi, tu, su + singular; mis, tus, sus + plural|[Mi] madre es profesora.=My mother is a teacher.|¿Dónde están [mis] llaves?=Where are my keys?
me gusta …|I like|me, te, le, nos, os or les + gusta + one thing or a verb; gustan + several things|Me [gusta] el café.=I like coffee.|Me [gustan] los gatos.=I like cats.
¿qué, dónde, cuándo …?|what; where; when|question word with an accent + verb|¿[Dónde] vives?=Where do you live?|¿[Qué] quieres?=What do you want?
querer / poder|to want; can|quiero, quieres, quiere, queremos, queréis, quieren; puedo, puedes, puede, podemos, podéis, pueden|[Quiero] dormir.=I want to sleep.|¿[Puedes] ayudarme?=Can you help me?
ir a + infinitivo|going to do|voy, vas, va, vamos, vais, van + a + infinitive|[Voy] a comer.=I am going to eat.|[Vamos] a ver una película.=We are going to watch a film.
este / ese / aquel|this; that; that over there|este, esta, estos, estas; ese, esa, esos, esas; aquel, aquella …|[Este] vino es bueno.=This wine is good.|¿De quién es [esa] maleta?=Whose suitcase is that?
al / del|to the; of the|a + el becomes al, de + el becomes del|Voy [al] mercado.=I am going to the market.|Es el coche [del] profesor.=It is the teacher's car.`,
  2: `
-é, -ó / -í, -ió (indefinido)|what happened|-ar: -é, -aste, -ó, -amos, -asteis, -aron; -er and -ir: -í, -iste, -ió, -imos, -isteis, -ieron|Ayer [hablé] con mi hermana.=Yesterday I talked to my sister.|[Comieron] en un restaurante.=They ate in a restaurant.
-aba / -ía (imperfecto)|was doing; used to do|-ar: -aba, -abas, -aba, -ábamos, -abais, -aban; -er and -ir: -ía, -ías, -ía, -íamos, -íais, -ían|De niño [jugaba] al fútbol.=As a child I used to play football.|[Tenía] mucha hambre.=I was very hungry.
haber + -ado, -ido (perfecto)|have done|he, has, ha, hemos, habéis, han + -ado or -ido|He [perdido] mi teléfono.=I have lost my phone.|¿Has [estado] en Perú?=Have you been to Peru?
estar + -ando, -iendo|to be doing right now|estoy, estás, está … + -ando for -ar, -iendo for -er and -ir|Estoy [leyendo] un libro.=I am reading a book.|Los niños están [jugando].=The children are playing.
-ré, -rás, -rá (futuro)|will|infinitive + -é, -ás, -á, -emos, -éis, -án|Mañana [lloverá].=It will rain tomorrow.|Te [llamaré] esta noche.=I will call you tonight.
lo / la / los / las + verbo|him; her; it; them|before the verb, or joined to the end of an infinitive|¿El libro? [Lo] tengo aquí.=The book? I have it here.|No [la] conozco.=I don't know her.
le / les / se + verbo|to him, to her; to them|before the verb. Before lo or la, le and les become se|[Le] doy el dinero.=I give him the money.|[Se] lo dije ayer.=I told her yesterday.
levantarse (verbos reflexivos)|oneself; part of many verbs|me, te, se, nos, os, se + verb|[Me] levanto a las siete.=I get up at seven.|Ella [se] llama Carmen.=Her name is Carmen.
más / menos … que|more; less than|más or menos + adjective + que; mejor for better, peor for worse|El tren es [más] rápido que el autobús.=The train is faster than the bus.|Hoy hace [menos] frío que ayer.=Today it is less cold than yesterday.
el más … de|the most|el or la + noun + más + adjective + de|Es la ciudad [más] grande del país.=It is the biggest city in the country.|Es mi [mejor] amigo.=He is my best friend.
tener que / hay que …|must; have to|tener que + infinitive for someone; hay que + infinitive for people in general|[Tengo que] estudiar.=I have to study.|[Hay que] esperar.=One has to wait.
por / para|because of, through, in exchange for; for, in order to|por + reason, way or price; para + purpose, goal or person|Este regalo es [para] ti.=This present is for you.|Gracias [por] tu ayuda.=Thank you for your help.
porque …|because|porque + sentence|Llego tarde [porque] perdí el tren.=I am late because I missed the train.|No salgo [porque] llueve.=I am not going out because it is raining.
hace …|for; ago|hace + time + que + present for what still goes on; past + hace + time for ago|[Hace] dos años que vivo aquí.=I have lived here for two years.|Llegó [hace] una hora.=He arrived an hour ago.
habla / hable|telling someone to do something|tú: the él form of the present; usted: -e for -ar, -a for -er and -ir|[Espera] un momento.=Wait a moment.|[Abra] la ventana, por favor.=Open the window, please.
nunca / nada / nadie|never; nothing; nobody|no + verb + nunca, nada or nadie; or one of them before the verb, without no|No quiero [nada].=I don't want anything.|[Nadie] lo sabe.=Nobody knows.
que (relativo)|who; which; that|noun + que + verb|La mujer [que] canta es mi tía.=The woman who is singing is my aunt.|El libro [que] leo es largo.=The book I am reading is long.
a + persona|marks a person as the object|verb + a + person|Veo [a] mi hermano.=I see my brother.|¿Conoces [a] mi madre?=Do you know my mother?`,
  3: `
que + subjuntivo|after a wish, a doubt or a feeling|-ar: -e, -es, -e, -emos, -éis, -en; -er and -ir: -a, -as, -a, -amos, -áis, -an|Quiero que [vengas].=I want you to come.|Espero que [estés] bien.=I hope you are well.
cuando + subjuntivo|when, for the future|cuando + subjunctive|Llámame cuando [llegues].=Call me when you arrive.|Te ayudaré cuando [tenga] tiempo.=I will help you when I have time.
no hables / no comas|telling someone not to do something|no + subjunctive|No [hables] tan alto.=Don't talk so loudly.|No [toque] eso, por favor.=Please don't touch that.
-ría, -rías (condicional)|would|infinitive + -ía, -ías, -ía, -íamos, -íais, -ían|Me [gustaría] viajar más.=I would like to travel more.|¿Qué [harías] tú?=What would you do?
si + presente|if, for something that may happen|si + present, then present or future|[Si] llueve, nos quedamos en casa.=If it rains, we stay at home.|[Si] quieres, te ayudaré.=If you want, I will help you.
si + -ara, -iera|if, for something that isn't so|si + ellos form of the past without -ron + -ra, -ras, -ra, -ramos, -rais, -ran; then condicional|Si [tuviera] dinero, compraría una casa.=If I had money, I would buy a house.|Si [fuera] rico, viajaría mucho.=If I were rich, I would travel a lot.
había + -ado, -ido (pluscuamperfecto)|had done|había, habías, había, habíamos, habíais, habían + -ado or -ido|El tren ya [había] salido.=The train had already left.|Nunca [habíamos] visto el mar.=We had never seen the sea.
se + verbo (impersonal)|people do; something is done|se + él form; the ellos form for several things|Aquí [se] habla español.=Spanish is spoken here.|¿Cómo [se] dice eso?=How do you say that?
ser + -ado, -ido (pasiva)|something is done|ser + past participle, which follows the noun; por for by whom|La novela fue [escrita] por una mujer.=The novel was written by a woman.|El puente fue [construido] en 1900.=The bridge was built in 1900.
aunque …|although; even if|aunque + ordinary verb for although; + subjunctive for even if|[Aunque] es tarde, sigue trabajando.=Although it is late, he is still working.|Iré [aunque] llueva.=I will go even if it rains.
para que …|so that|para que + subjunctive|Hablo despacio [para que] me entiendas.=I speak slowly so that you understand me.|Abre la puerta [para que] entre el perro.=Open the door so that the dog comes in.
seguir / llevar + -ando|to be still doing; to have been doing|seguir + -ando or -iendo; llevar + time + -ando or -iendo|[Sigue] lloviendo.=It is still raining.|[Llevo] dos horas esperando.=I have been waiting for two hours.
acabar de / volver a|to have just done; to do again|acabar de or volver a + infinitive|[Acabo de] llegar.=I have just arrived.|Quiero [volver a] leer este libro.=I want to read this book again.
dijo que …|telling what someone said|after a past verb, present becomes imperfecto and future becomes condicional|Dijo que [estaba] enfermo.=He said that he was ill.|Dijo que [vendría] más tarde.=She said that she would come later.
cuanto más …, más …|the more …, the more …|cuanto más or menos + verb, más or menos + verb|[Cuanto] más leo, más aprendo.=The more I read, the more I learn.|[Cuanto] menos duermo, peor trabajo.=The less I sleep, the worse I work.
lo … / lo que …|the … thing; what|lo + adjective; lo que + verb|[Lo] importante es la salud.=The important thing is health.|No entiendo [lo que] dices.=I don't understand what you are saying.
ojalá …|I hope; if only|ojalá + subjunctive|[Ojalá] tengas suerte.=I hope you are lucky.|[Ojalá] no llueva mañana.=I hope it doesn't rain tomorrow.`,
});
