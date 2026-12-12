/* Textos de mensajes, cartas y dossier. Los huecos entre llaves los rellena la app:
   {yo} {nombre} {fecha} {precio} {duracion} {garantia} {web} {ig} {whatsapp} {email} {mural} */
'use strict';

const IDIOMAS = { es: 'Castellano', ca: 'Català', en: 'English' };

const PLANTILLAS = {
  consulta: {
    titulo: 'Consulta: pedir información',
    uso: 'Para un primer contacto. Preguntas a quién dirigirte; sin precios ni ofertas.',
    es: `Hola:

Soy {yo}, muralista en Barcelona.{mural} Os escribo para haceros una consulta: ¿quién lleva en {nombre} los temas de imagen y mejora de vuestros espacios, como la pintura decorativa o los murales?

Me gustaría saber a quién dirigirme y si os iría bien que os hiciera llegar información sobre mi trabajo.

Muchas gracias por vuestro tiempo.

Un saludo,
{yo}
{whatsapp} · {web}

Si preferís que no vuelva a escribiros, decídmelo y no lo haré.`,
    ca: `Hola:

Soc la {yo}, muralista a Barcelona.{mural} Us escric per fer-vos una consulta: qui porta a {nombre} els temes d'imatge i millora dels vostres espais, com la pintura decorativa o els murals?

M'agradaria saber a qui adreçar-me i si us aniria bé que us fes arribar informació sobre la meva feina.

Moltes gràcies pel vostre temps.

Una salutació,
{yo}
{whatsapp} · {web}

Si preferiu que no us torni a escriure, digueu-m'ho i no ho faré.`,
    en: `Hello,

I'm {yo}, a mural artist based in Barcelona.{mural} I'm writing with a question: who at {nombre} looks after the look and improvement of your spaces, such as decorative painting or murals?

I'd like to know who to speak to, and whether you'd be happy for me to send some information about my work.

Thank you for your time.

Best regards,
{yo}
{whatsapp} · {web}

If you'd rather I didn't write again, just tell me and I won't.`,
  },

  recordatorio: {
    titulo: 'Seguimiento de una consulta sin respuesta',
    uso: 'Para volver a preguntar, pasadas un par de semanas. Corto y sin presionar.',
    es: `Hola:

Soy {yo}, muralista en Barcelona. Os escribí hace unos días para preguntar quién lleva en {nombre} los temas de imagen y mejora de vuestros espacios.

Entiendo que estáis ocupados. Si me indicáis a quién dirigirme, o si preferís que pase por allí, me adapto a lo que os vaya mejor.

Gracias y un saludo,
{yo}
{whatsapp} · {web}

Si preferís que no vuelva a escribiros, decídmelo y no lo haré.`,
    ca: `Hola:

Soc la {yo}, muralista a Barcelona. Us vaig escriure fa uns dies per preguntar qui porta a {nombre} els temes d'imatge i millora dels vostres espais.

Entenc que aneu enfeinats. Si m'indiqueu a qui adreçar-me, o si preferiu que hi passi, m'adapto al que us vagi millor.

Gràcies i una salutació,
{yo}
{whatsapp} · {web}

Si preferiu que no us torni a escriure, digueu-m'ho i no ho faré.`,
    en: `Hello,

I'm {yo}, a mural artist based in Barcelona. I wrote a few days ago to ask who at {nombre} looks after the look and improvement of your spaces.

I understand you're busy. If you can tell me who to speak to, or if you'd rather I dropped by, I'm happy to fit around you.

Thank you and best regards,
{yo}
{whatsapp} · {web}

If you'd rather I didn't write again, just tell me and I won't.`,
  },

  respuesta: {
    titulo: 'Respuesta a quien te pidió información',
    uso: 'Para cuando te han contestado o te han pedido información.',
    es: `Hola:

Soy {yo}, muralista en Barcelona. El {fecha} me pedisteis información sobre un mural, así que os la envío.

Pinto murales a medida, con mi propio estilo adaptado a cada espacio. El proceso es sencillo: visito el lugar, preparo un boceto sobre una foto de vuestra pared y, cuando lo aprobáis, lo pinto en {duracion}. Los proyectos parten de {precio} € + IVA.{mural}

Podéis ver mi trabajo en {web} y en Instagram ({ig}).

¿Os va bien que pase a ver el espacio esta semana?

Un saludo,
{yo}
{whatsapp}

Os escribo porque me pedisteis esta información. Si preferís que no vuelva a escribiros, decídmelo y no lo haré.`,
    ca: `Hola:

Soc la {yo}, muralista a Barcelona. El {fecha} em vau demanar informació sobre un mural, i us l'envio.

Pinto murals a mida, amb el meu propi estil adaptat a cada espai. El procés és senzill: visito el lloc, preparo un esbós sobre una foto de la vostra paret i, quan l'aproveu, el pinto en {duracion}. Els projectes parteixen de {precio} € + IVA.{mural}

Podeu veure la meva feina a {web} i a Instagram ({ig}).

Us va bé que passi a veure l'espai aquesta setmana?

Una salutació,
{yo}
{whatsapp}

Us escric perquè em vau demanar aquesta informació. Si preferiu que no us torni a escriure, digueu-m'ho i no ho faré.`,
    en: `Hello,

I'm {yo}, a mural artist based in Barcelona. On {fecha} you asked me for information about a mural, so here it is.

I paint made-to-measure murals in my own style, adapted to each space. The process is simple: I visit the site, prepare a sketch on a photo of your wall and, once you approve it, paint it in {duracion}. Projects start at {precio} € + VAT.{mural}

You can see my work at {web} and on Instagram ({ig}).

Would it suit you if I came by to see the space this week?

Best regards,
{yo}
{whatsapp}

I'm writing because you asked for this information. If you'd rather I didn't write again, just tell me and I won't.`,
  },

  propuesta: {
    titulo: 'Recordatorio de una propuesta ya enviada',
    uso: 'Para quien ya recibió tu propuesta porque te la pidió. Un solo recordatorio.',
    es: `Hola:

Soy {yo}. Os envié la propuesta del mural hace unos días y quería saber si tenéis alguna duda o queréis algún cambio en el boceto.

Si lo vais a tratar en una reunión, puedo prepararos una hoja resumen con el precio, los plazos y la garantía.

Un saludo,
{yo}
{whatsapp}

Si preferís que no vuelva a escribiros, decídmelo y no lo haré.`,
    ca: `Hola:

Soc la {yo}. Us vaig enviar la proposta del mural fa uns dies i volia saber si teniu cap dubte o voleu algun canvi a l'esbós.

Si ho heu de tractar en una reunió, us puc preparar un full resum amb el preu, els terminis i la garantia.

Una salutació,
{yo}
{whatsapp}

Si preferiu que no us torni a escriure, digueu-m'ho i no ho faré.`,
    en: `Hello,

This is {yo}. I sent you the mural proposal a few days ago and wanted to check whether you have any questions or would like changes to the sketch.

If you're discussing it at a meeting, I can prepare a one-page summary with the price, timing and guarantee.

Best regards,
{yo}
{whatsapp}

If you'd rather I didn't write again, just tell me and I won't.`,
  },

  testimonio: {
    titulo: 'Pedir opinión y presentación a un cliente',
    uso: 'Para clientes para los que ya has pintado. Es tu mejor fuente de nuevos encargos.',
    es: `Hola:

Soy {yo}. Espero que sigáis contentos con el mural. Quería pediros dos favores pequeños:

1. Unas líneas con vuestra opinión, que pueda enseñar a otras comunidades o negocios (con vuestro nombre o solo con el de la finca, como prefiráis).
2. Si conocéis a alguien a quien le pueda interesar un mural parecido, ¿me lo presentaríais o le pasaríais mi contacto?

Muchas gracias,
{yo}
{whatsapp}`,
    ca: `Hola:

Soc la {yo}. Espero que continueu contents amb el mural. Us volia demanar dos petits favors:

1. Unes línies amb la vostra opinió, que pugui ensenyar a altres comunitats o negocis (amb el vostre nom o només amb el de la finca, com preferiu).
2. Si coneixeu algú a qui li pugui interessar un mural semblant, me'l presentaríeu o li passaríeu el meu contacte?

Moltes gràcies,
{yo}
{whatsapp}`,
  },

  cartaAdmin: {
    titulo: 'Carta para un administrador de fincas',
    imprimir: true,
    uso: 'Para imprimir y entregar en la oficina o enviar por correo postal.',
    es: `{nombre}

Asunto: murales para entradas de garaje con pintadas

Buenos días:

Soy {yo}, muralista en Barcelona. Pinto las entradas de garaje de comunidades de propietarios: la puerta, el marco y los muros de la rampa, con un diseño hecho para cada finca.{mural}

Para la comunidad es una mejora visible y, en mi experiencia, una entrada pintada recibe menos pintadas y es más fácil de mantener. Para vosotros, es una propuesta lista para llevar a la junta:

· Boceto sobre una foto de la entrada, para adjuntar a la convocatoria.
· Precio cerrado desde {precio} € + IVA, con factura.
· Trabajo en {duracion}, sin cortar el acceso de vehículos.
· {garantia}.

Si en alguna de vuestras fincas hay una entrada que dé problemas, puedo pasar a verla y preparar el boceto sin compromiso.

Podéis ver mi trabajo en {web} o escribirme escaneando el código de la hoja adjunta.

Atentamente,
{yo}
{whatsapp} · {email}

Os escribo porque administráis fincas en la zona; vuestra dirección procede de vuestra propia web. Si preferís no recibir más comunicaciones mías, decídmelo y no volveré a escribiros.`,
    ca: `{nombre}

Assumpte: murals per a entrades de garatge amb pintades

Bon dia:

Soc la {yo}, muralista a Barcelona. Pinto les entrades de garatge de comunitats de propietaris: la porta, el marc i els murs de la rampa, amb un disseny fet per a cada finca.{mural}

Per a la comunitat és una millora visible i, per la meva experiència, una entrada pintada rep menys pintades i és més fàcil de mantenir. Per a vosaltres, és una proposta a punt per portar a la junta:

· Esbós sobre una foto de l'entrada, per adjuntar a la convocatòria.
· Preu tancat des de {precio} € + IVA, amb factura.
· Feina en {duracion}, sense tallar l'accés de vehicles.
· {garantia}.

Si en alguna de les vostres finques hi ha una entrada que doni problemes, puc passar a veure-la i preparar l'esbós sense compromís.

Podeu veure la meva feina a {web} o escriure'm escanejant el codi del full adjunt.

Atentament,
{yo}
{whatsapp} · {email}

Us escric perquè administreu finques a la zona; la vostra adreça prové del vostre propi web. Si preferiu no rebre més comunicacions meves, digueu-m'ho i no us tornaré a escriure.`,
  },

  cartaComunidad: {
    titulo: 'Carta para una comunidad de propietarios',
    imprimir: true,
    uso: 'En sobre cerrado, dirigida a la comunidad (no a una persona). Entrégala al conserje si acepta, o al administrador.',
    es: `Comunidad de propietarios
A la atención de la presidencia
{nombre}

Buenos días:

Soy {yo}, muralista en Barcelona. He visto la entrada de vuestro garaje y creo que podría quedar muy bien con un mural hecho a medida: la puerta, el marco y los muros de la rampa.{mural}

Os preparo, sin compromiso, un boceto sobre una foto de la entrada y un presupuesto cerrado (desde {precio} € + IVA) para que podáis tratarlo en la próxima junta. El trabajo se hace en {duracion} y no corta el acceso de vehículos. {garantia}.

Si os interesa, podéis escribirme escaneando el código de la hoja adjunta o pedirle a vuestro administrador que me contacte.

Atentamente,
{yo}
{whatsapp} · {web}

Esta carta va dirigida a la comunidad y no guardo datos personales de nadie. Si no os interesa, no volveré a escribiros.`,
    ca: `Comunitat de propietaris
A l'atenció de la presidència
{nombre}

Bon dia:

Soc la {yo}, muralista a Barcelona. He vist l'entrada del vostre garatge i crec que podria quedar molt bé amb un mural fet a mida: la porta, el marc i els murs de la rampa.{mural}

Us preparo, sense compromís, un esbós sobre una foto de l'entrada i un pressupost tancat (des de {precio} € + IVA) perquè el pugueu tractar a la propera junta. La feina es fa en {duracion} i no talla l'accés de vehicles. {garantia}.

Si us interessa, em podeu escriure escanejant el codi del full adjunt o demanar al vostre administrador que em contacti.

Atentament,
{yo}
{whatsapp} · {web}

Aquesta carta va adreçada a la comunitat i no guardo dades personals de ningú. Si no us interessa, no us tornaré a escriure.`,
  },

  cartaLocal: {
    titulo: 'Carta para un restaurante, hotel o comercio',
    imprimir: true,
    uso: 'Para imprimir y dejar en mano en horario tranquilo, junto con el dossier.',
    es: `{nombre}

Buenos días:

Soy {yo}, muralista en Barcelona. Pinto murales de autor para restaurantes, hoteles y comercios: una pared con carácter que la gente fotografía y recuerda.{mural}

Trabajo con mi propio estilo, adaptado a vuestro espacio y a vuestra historia. Preparo un boceto sobre una foto de la pared, pinto fuera de vuestro horario de servicio y termino en {duracion}. Los proyectos parten de {precio} € + IVA.

Si estáis preparando una apertura o una reforma, me encantaría enseñaros ideas. Podéis ver mi trabajo en {web} o escribirme escaneando el código de la hoja adjunta.

Un saludo,
{yo}
{whatsapp} · {ig}

Os dejo esta carta en mano y no guardo datos personales de nadie. Si no os interesa, no volveré a molestaros.`,
    ca: `{nombre}

Bon dia:

Soc la {yo}, muralista a Barcelona. Pinto murals d'autor per a restaurants, hotels i comerços: una paret amb caràcter que la gent fotografia i recorda.{mural}

Treballo amb el meu propi estil, adaptat al vostre espai i a la vostra història. Preparo un esbós sobre una foto de la paret, pinto fora del vostre horari de servei i acabo en {duracion}. Els projectes parteixen de {precio} € + IVA.

Si esteu preparant una obertura o una reforma, m'encantaria ensenyar-vos idees. Podeu veure la meva feina a {web} o escriure'm escanejant el codi del full adjunt.

Una salutació,
{yo}
{whatsapp} · {ig}

Us deixo aquesta carta en mà i no guardo dades personals de ningú. Si no us interessa, no us tornaré a molestar.`,
    en: `{nombre}

Hello,

I'm {yo}, a mural artist based in Barcelona. I paint artist-led murals for restaurants, hotels and shops: a wall with character that people photograph and remember.{mural}

I work in my own style, adapted to your space and your story. I prepare a sketch on a photo of the wall, paint outside your service hours and finish in {duracion}. Projects start at {precio} € + VAT.

If you're preparing an opening or a refurbishment, I'd love to show you some ideas. You can see my work at {web} or message me by scanning the code on the attached sheet.

Best regards,
{yo}
{whatsapp} · {ig}

I'm leaving this letter by hand and keep no personal data about anyone. If it's not for you, I won't bother you again.`,
  },

  dm: {
    titulo: 'Mensaje directo de Instagram',
    uso: 'Una pregunta corta a la cuenta del negocio. De una en una y sin repetir.',
    es: `Hola, soy {yo}, muralista en Barcelona. Me gusta mucho vuestro espacio. ¿Con quién podría hablar sobre la decoración del local? ¡Gracias!`,
    ca: `Hola, soc la {yo}, muralista a Barcelona. M'agrada molt el vostre espai. Amb qui podria parlar sobre la decoració del local? Gràcies!`,
    en: `Hi, I'm {yo}, a mural artist in Barcelona. I really like your space. Who could I talk to about the decoration of the venue? Thanks!`,
  },
};

const DOSSIER = {
  es: {
    titulo: 'Murales por encargo',
    comunidad: { sub: 'Para la entrada de vuestro garaje', intro: 'Un mural hecho a medida para la puerta, el marco y los muros de la rampa. Una mejora que se ve desde la calle y que cuida la finca.' },
    local: { sub: 'Para restaurantes, hoteles y comercios', intro: 'Un mural de autor, pensado para vuestro espacio y vuestra historia. Una pared que la gente fotografía y recuerda.' },
    incluye: 'Qué incluye', proceso: 'Cómo trabajo',
    pasos: ['Visito el espacio y tomo medidas y fotos.', 'Preparo un boceto sobre una foto de vuestra pared.', 'Lo ajustamos hasta que lo aprobáis.', 'Pinto en {duracion} y dejo todo limpio.'],
    precio: 'Precio', precioTxt: 'Proyectos desde {precio} € + IVA. Presupuesto cerrado y factura.',
    garantia: 'Garantía', contacto: 'Hablemos', escanea: 'Escanea el código para escribirme por WhatsApp',
    legal: 'Papel reciclable: por favor, recíclalo. Este documento se entrega en mano; no guardo ningún dato vuestro salvo que me escribáis.',
  },
  ca: {
    titulo: 'Murals per encàrrec',
    comunidad: { sub: 'Per a l\'entrada del vostre garatge', intro: 'Un mural fet a mida per a la porta, el marc i els murs de la rampa. Una millora que es veu des del carrer i que cuida la finca.' },
    local: { sub: 'Per a restaurants, hotels i comerços', intro: 'Un mural d\'autor, pensat per al vostre espai i la vostra història. Una paret que la gent fotografia i recorda.' },
    incluye: 'Què inclou', proceso: 'Com treballo',
    pasos: ['Visito l\'espai i prenc mides i fotos.', 'Preparo un esbós sobre una foto de la vostra paret.', 'L\'ajustem fins que l\'aproveu.', 'Pinto en {duracion} i ho deixo tot net.'],
    precio: 'Preu', precioTxt: 'Projectes des de {precio} € + IVA. Pressupost tancat i factura.',
    garantia: 'Garantia', contacto: 'Parlem-ne', escanea: 'Escaneja el codi per escriure\'m per WhatsApp',
    legal: 'Paper reciclable: si us plau, recicla\'l. Aquest document s\'entrega en mà; no guardo cap dada vostra tret que m\'escriviu.',
  },
  en: {
    titulo: 'Murals on commission',
    comunidad: { sub: 'For your garage entrance', intro: 'A made-to-measure mural for the door, the frame and the ramp walls. An improvement you can see from the street that looks after the building.' },
    local: { sub: 'For restaurants, hotels and shops', intro: 'An artist-led mural designed for your space and your story. A wall people photograph and remember.' },
    incluye: 'What is included', proceso: 'How I work',
    pasos: ['I visit the space and take measurements and photos.', 'I prepare a sketch on a photo of your wall.', 'We adjust it until you approve it.', 'I paint in {duracion} and leave everything clean.'],
    precio: 'Price', precioTxt: 'Projects from {precio} € + VAT. Fixed quote and invoice.',
    garantia: 'Guarantee', contacto: 'Let\'s talk', escanea: 'Scan the code to message me on WhatsApp',
    legal: 'Recyclable paper: please recycle. This document is handed over in person; I keep no data about you unless you write to me.',
  },
};
